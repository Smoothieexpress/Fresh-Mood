import "server-only";
import { randomBytes, randomInt } from "node:crypto";
import { db } from "./db";
import { priceCart, type CartLineInput, type PricingProduct } from "./pricing";
import { allowedNextStatuses } from "./order-status";
import { getSettings, loyaltyConfig, paymentMode } from "./settings";
import { loyaltyEarned } from "./pricing";
import { onOrderPlaced, onStatusChanged } from "./notifications";
import { deductStock } from "./stock";
import type { OrderStatus, PaymentMethod } from "@/generated/prisma/enums";

const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

function orderCode() {
  let s = "";
  for (let i = 0; i < 6; i++) s += CODE_ALPHABET[randomInt(CODE_ALPHABET.length)];
  return `FM-${s}`;
}

export async function loadPricingProducts(ids: string[]): Promise<PricingProduct[]> {
  const products = await db.product.findMany({
    where: { id: { in: [...new Set(ids)] } },
    include: { optionGroups: { include: { options: true }, orderBy: { position: "asc" } } },
  });
  return products.map((p) => ({
    id: p.id,
    name: p.name,
    price: p.price,
    categoryId: p.categoryId,
    isAvailable: p.isAvailable,
    isArchived: p.isArchived,
    optionGroups: p.optionGroups.map((g) => ({
      id: g.id,
      name: g.name,
      minSelect: g.minSelect,
      maxSelect: g.maxSelect,
      options: g.options.map((o) => ({ id: o.id, name: o.name, priceDelta: o.priceDelta, isAvailable: o.isAvailable })),
    })),
  }));
}

export async function quoteCart(input: {
  lines: CartLineInput[];
  fulfillment: "DELIVERY" | "PICKUP";
  zoneId?: string | null;
  promoCode?: string | null;
  customerPhone?: string | null;
  userId?: string | null;
  usePoints?: boolean;
}) {
  const products = await loadPricingProducts(input.lines.map((l) => l.productId));
  const zone = input.zoneId ? await db.deliveryZone.findUnique({ where: { id: input.zoneId } }) : null;
  const code = input.promoCode?.trim().toUpperCase();
  const promo = code ? await db.promoCode.findUnique({ where: { code } }) : null;
  const previous =
    input.userId || input.customerPhone
      ? await db.order.count({
          where: {
            status: { notIn: ["CANCELLED"] },
            OR: [
              ...(input.userId ? [{ userId: input.userId }] : []),
              ...(input.customerPhone ? [{ customerPhone: input.customerPhone }] : []),
            ],
          },
        })
      : 0;
  let loyalty = null;
  if (input.userId && input.usePoints) {
    const cfg = loyaltyConfig(await getSettings());
    const u = await db.user.findUnique({ where: { id: input.userId }, select: { loyaltyPoints: true } });
    if (cfg.enabled && u) loyalty = { use: true, balance: u.loyaltyPoints, pointValue: cfg.pointValue, minRedeem: cfg.minRedeem, maxPercent: cfg.maxPercent };
  }
  const result = priceCart({
    lines: input.lines,
    products,
    fulfillment: input.fulfillment,
    zone,
    promo,
    isFirstOrder: previous === 0,
    loyalty,
  });
  if (code && !promo && result.ok) result.warnings.push("Code promo inconnu.");
  return result;
}

export type CreateOrderInput = {
  idempotencyKey: string;
  lines: CartLineInput[];
  fulfillment: "DELIVERY" | "PICKUP";
  zoneId: string | null;
  addressText: string | null;
  landmark: string | null;
  customerName: string;
  customerPhone: string; // déjà normalisé
  note: string | null;
  promoCode: string | null;
  paymentMethod: PaymentMethod;
  userId: string | null;
  usePoints?: boolean;
  saveAddressLabel?: string | null; // client connecté : enregistrer cette adresse
};

export type CreateOrderResult =
  | { ok: true; code: string; trackingToken: string }
  | { ok: false; errors: string[] };

export async function createOrder(input: CreateOrderInput): Promise<CreateOrderResult> {
  // Double clic / double envoi : on renvoie la commande déjà créée.
  const existing = await db.order.findUnique({ where: { idempotencyKey: input.idempotencyKey } });
  if (existing) return { ok: true, code: existing.code, trackingToken: existing.trackingToken };

  const settings = await getSettings();
  if (input.paymentMethod === "CASH_ON_DELIVERY" && settings.cashOnDelivery !== "true") {
    return { ok: false, errors: ["Le paiement à la livraison n'est pas proposé pour le moment."] };
  }
  if (input.fulfillment === "PICKUP" && settings.pickupEnabled !== "true") {
    return { ok: false, errors: ["Le retrait sur place n'est pas proposé pour le moment."] };
  }
  if (input.fulfillment === "DELIVERY" && !input.addressText) {
    return { ok: false, errors: ["Indique ton adresse de livraison."] };
  }

  const priced = await quoteCart(input);
  if (!priced.ok) return priced;
  const { quote } = priced;

  const isCash = input.paymentMethod === "CASH_ON_DELIVERY";
  const status: OrderStatus = isCash ? "PENDING_CONFIRMATION" : "PAYMENT_PENDING";

  try {
    const order = await db.$transaction(async (tx) => {
      if (quote.promo) {
        // Incrément atomique : refuse si la limite a été atteinte entre-temps.
        const updated = await tx.promoCode.updateMany({
          where: {
            id: quote.promo.id,
            isActive: true,
            ...(quote.promo.maxUses !== null ? { usedCount: { lt: quote.promo.maxUses } } : {}),
          },
          data: { usedCount: { increment: 1 } },
        });
        if (updated.count === 0) throw new PromoExhausted();
      }
      if (quote.loyaltyPointsUsed > 0 && input.userId) {
        // Débit atomique : refuse si le solde a baissé entre-temps.
        const debited = await tx.user.updateMany({
          where: { id: input.userId, loyaltyPoints: { gte: quote.loyaltyPointsUsed } },
          data: { loyaltyPoints: { decrement: quote.loyaltyPointsUsed } },
        });
        if (debited.count === 0) throw new PointsChanged();
      }
      if (input.userId && input.saveAddressLabel && input.fulfillment === "DELIVERY" && input.addressText) {
        const count = await tx.address.count({ where: { userId: input.userId } });
        const same = await tx.address.findFirst({ where: { userId: input.userId, details: input.addressText } });
        if (count < 10 && !same) {
          await tx.address.create({
            data: {
              userId: input.userId,
              label: input.saveAddressLabel.slice(0, 40),
              district: quote.zone?.name ?? "",
              city: "",
              details: input.addressText,
              landmark: input.landmark,
              zoneId: quote.zone?.id ?? null,
            },
          });
        }
      }

      const created = await tx.order.create({
        data: {
          code: orderCode(),
          trackingToken: randomBytes(18).toString("base64url"),
          idempotencyKey: input.idempotencyKey,
          userId: input.userId,
          customerName: input.customerName,
          customerPhone: input.customerPhone,
          fulfillment: input.fulfillment,
          zoneId: quote.zone?.id ?? null,
          zoneName: quote.zone?.name ?? null,
          addressText: input.fulfillment === "DELIVERY" ? input.addressText : null,
          landmark: input.fulfillment === "DELIVERY" ? input.landmark : null,
          note: input.note,
          subtotal: quote.subtotal,
          discount: quote.discount,
          loyaltyDiscount: quote.loyaltyDiscount,
          loyaltyPointsUsed: quote.loyaltyPointsUsed,
          deliveryFee: quote.deliveryFee,
          total: quote.total,
          promoCode: quote.promo?.code ?? null,
          promoCodeId: quote.promo?.id ?? null,
          paymentMethod: input.paymentMethod,
          status,
          items: {
            create: quote.lines.map((l) => ({
              productId: l.productId,
              productName: l.productName,
              basePrice: l.basePrice,
              unitPrice: l.unitPrice,
              quantity: l.quantity,
              lineTotal: l.lineTotal,
              note: l.note,
              options: { create: l.options },
            })),
          },
          payments: {
            create: {
              method: input.paymentMethod,
              provider: isCash ? "cash" : paymentMode() === "live" ? "kkiapay" : "demo",
              amount: quote.total,
              reference: `PAY-${randomBytes(8).toString("hex").toUpperCase()}`,
            },
          },
          history: { create: { status, note: "Commande passée par le client" } },
        },
      });
      if (created.loyaltyPointsUsed > 0 && input.userId) {
        await tx.loyaltyTransaction.create({
          data: { userId: input.userId, points: -created.loyaltyPointsUsed, reason: "order.used", orderId: created.id },
        });
      }
      return created;
    });
    await onOrderPlaced(order.id);
    return { ok: true, code: order.code, trackingToken: order.trackingToken };
  } catch (e) {
    if (e instanceof PromoExhausted) return { ok: false, errors: ["Ce code promo vient d'atteindre sa limite."] };
    if (e instanceof PointsChanged) return { ok: false, errors: ["Ton solde de points a changé. Recharge la page."] };
    // Requête concurrente avec la même clé : la première a gagné.
    const again = await db.order.findUnique({ where: { idempotencyKey: input.idempotencyKey } });
    if (again) return { ok: true, code: again.code, trackingToken: again.trackingToken };
    throw e;
  }
}

class PromoExhausted extends Error {}
class PointsChanged extends Error {}

export async function changeOrderStatus(params: {
  orderId: string;
  to: OrderStatus;
  userId: string;
  note?: string;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  const result = await db.$transaction(async (tx) => {
    const order = await tx.order.findUnique({ where: { id: params.orderId }, include: { payments: true } });
    if (!order) return { ok: false as const, error: "Commande introuvable." };
    const paid = order.payments.some((p) => p.status === "SUCCEEDED");
    if (!allowedNextStatuses(order.status, order.fulfillment, paid).includes(params.to)) {
      return { ok: false as const, error: "Ce changement de statut n'est pas autorisé." };
    }
    // Mise à jour conditionnelle : si quelqu'un a changé le statut entre-temps, on refuse.
    const res = await tx.order.updateMany({ where: { id: order.id, status: order.status }, data: { status: params.to } });
    if (res.count === 0) return { ok: false as const, error: "La commande a été modifiée entre-temps. Recharge la page." };
    await tx.orderStatusHistory.create({
      data: { orderId: order.id, status: params.to, note: params.note, changedById: params.userId },
    });
    // Paiement à la livraison : encaissé à la remise.
    if (params.to === "DELIVERED") {
      await tx.payment.updateMany({ where: { orderId: order.id, provider: "cash", status: "PENDING" }, data: { status: "SUCCEEDED" } });
    }
    if (params.to === "REFUNDED") {
      await tx.payment.updateMany({ where: { orderId: order.id, status: "SUCCEEDED" }, data: { status: "REFUNDED" } });
    }
    if (params.to === "CANCELLED") {
      await tx.payment.updateMany({ where: { orderId: order.id, status: "PENDING" }, data: { status: "CANCELLED" } });
    }
    if (params.to === "DELIVERED") {
      await tx.order.update({ where: { id: order.id }, data: { deliveredAt: new Date() } });
    }
    await applyLoyalty(tx, order.id, params.to);
    if (params.to === "PREPARING") await deductStock(tx, order.id, params.userId);
    return { ok: true as const };
  });
  if (result.ok) await onStatusChanged(params.orderId, params.to);
  return result;
}

type Tx = Parameters<Parameters<typeof db.$transaction>[0]>[0];

/** Points de fidélité : gagnés à la livraison, rendus si la commande est annulée, repris si remboursée. */
async function applyLoyalty(tx: Tx, orderId: string, to: OrderStatus) {
  const order = await tx.order.findUnique({ where: { id: orderId } });
  if (!order?.userId) return;
  const userId = order.userId;
  const done = async (reason: string) => (await tx.loyaltyTransaction.count({ where: { orderId, reason } })) > 0;

  if (to === "DELIVERED" && !order.loyaltyAwarded) {
    const cfg = loyaltyConfig(await getSettings());
    const points = cfg.enabled ? loyaltyEarned(order.subtotal - order.discount - order.loyaltyDiscount, cfg.earnPer100) : 0;
    await tx.order.update({ where: { id: orderId }, data: { loyaltyAwarded: true } });
    if (points > 0) {
      await tx.user.update({ where: { id: userId }, data: { loyaltyPoints: { increment: points } } });
      await tx.loyaltyTransaction.create({ data: { userId, points, reason: "order.earned", orderId } });
    }
  }
  if ((to === "CANCELLED" || to === "REFUNDED") && order.loyaltyPointsUsed > 0 && !(await done("order.refund"))) {
    await tx.user.update({ where: { id: userId }, data: { loyaltyPoints: { increment: order.loyaltyPointsUsed } } });
    await tx.loyaltyTransaction.create({ data: { userId, points: order.loyaltyPointsUsed, reason: "order.refund", orderId } });
  }
  if (to === "REFUNDED" && order.loyaltyAwarded && !(await done("order.revoke"))) {
    const earned = await tx.loyaltyTransaction.aggregate({ where: { orderId, reason: "order.earned" }, _sum: { points: true } });
    const user = await tx.user.findUnique({ where: { id: userId }, select: { loyaltyPoints: true } });
    const take = Math.min(earned._sum.points ?? 0, user?.loyaltyPoints ?? 0);
    if (take > 0) {
      await tx.user.update({ where: { id: userId }, data: { loyaltyPoints: { decrement: take } } });
      await tx.loyaltyTransaction.create({ data: { userId, points: -take, reason: "order.revoke", orderId } });
    }
  }
}

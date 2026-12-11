/**
 * Tests d'intégration sur une vraie base PostgreSQL (DATABASE_URL), avec les données de démo.
 * Ignorés si la démo n'est pas chargée.
 */
import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { changeOrderStatus, createOrder } from "@/lib/orders";

const demo = await db.product.findUnique({ where: { slug: "exemple-poulet-riz-legumes" } }).catch(() => null);

describe.skipIf(!demo)("commandes (base réelle)", () => {
  const input = () => ({
    idempotencyKey: randomUUID(),
    lines: [{ productId: demo!.id, quantity: 1, optionIds: [] }],
    fulfillment: "PICKUP" as const,
    zoneId: null, addressText: null, landmark: null,
    customerName: "Test intégration", customerPhone: "+2290199999999",
    note: null, promoCode: null, paymentMethod: "MTN_MOMO" as const, userId: null,
  });

  it("deux envois simultanés avec la même clé ne créent qu'une commande", async () => {
    const data = input();
    const [a, b, c] = await Promise.all([createOrder(data), createOrder(data), createOrder(data)]);
    expect(a.ok && b.ok && c.ok).toBe(true);
    if (a.ok && b.ok && c.ok) expect(new Set([a.code, b.code, c.code]).size).toBe(1);
    expect(await db.order.count({ where: { idempotencyKey: data.idempotencyKey } })).toBe(1);
  });

  it("une commande en attente de paiement ne peut pas être confirmée sans paiement", async () => {
    const r = await createOrder(input());
    if (!r.ok) throw new Error("création");
    const order = await db.order.findUniqueOrThrow({ where: { code: r.code } });
    expect(order.status).toBe("PAYMENT_PENDING");
    expect(order.total).toBe(demo!.price); // prix lu en base
    const admin = await db.user.findFirstOrThrow({ where: { role: "SUPER_ADMIN" } });
    expect((await changeOrderStatus({ orderId: order.id, to: "CONFIRMED", userId: admin.id })).ok).toBe(false);
    // Deux changements concurrents : un seul gagne.
    const [x, y] = await Promise.all([
      changeOrderStatus({ orderId: order.id, to: "CANCELLED", userId: admin.id }),
      changeOrderStatus({ orderId: order.id, to: "CANCELLED", userId: admin.id }),
    ]);
    expect([x.ok, y.ok].filter(Boolean).length).toBe(1);
    const p = await db.payment.findFirstOrThrow({ where: { orderId: order.id } });
    expect(p.status).toBe("CANCELLED");
  });

  it("un code promo à usage limité n'est pas dépassé en cas de commandes simultanées", async () => {
    const code = `T${Date.now()}`;
    await db.promoCode.create({ data: { code, type: "FIXED", value: 100, maxUses: 1 } });
    const results = await Promise.all([1, 2, 3].map(() => createOrder({ ...input(), promoCode: code })));
    const withDiscount = await db.order.count({ where: { promoCode: code } });
    expect(withDiscount).toBe(1);
    expect(results.filter((r) => !r.ok).length + withDiscount).toBeGreaterThanOrEqual(1);
    expect((await db.promoCode.findUniqueOrThrow({ where: { code } })).usedCount).toBe(1);
  });
});

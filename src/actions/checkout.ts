"use server";

import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { createOrder, quoteCart } from "@/lib/orders";
import { normalizePhone } from "@/lib/phone";

const lineSchema = z.object({
  productId: z.string().min(1).max(40),
  quantity: z.number().int().min(1).max(50),
  optionIds: z.array(z.string().min(1).max(40)).max(30),
  note: z.string().max(300).optional(),
});

const quoteSchema = z.object({
  lines: z.array(lineSchema).min(1).max(30),
  fulfillment: z.enum(["DELIVERY", "PICKUP"]),
  zoneId: z.string().max(40).nullable(),
  promoCode: z.string().max(40).nullable(),
  customerPhone: z.string().max(30).nullable().optional(),
  usePoints: z.boolean().optional(),
});

export type QuoteView =
  | {
      ok: true;
      subtotal: number;
      discount: number;
      loyaltyDiscount: number;
      loyaltyPointsUsed: number;
      deliveryFee: number;
      total: number;
      promoApplied: string | null;
      warnings: string[];
      lines: { productId: string; unitPrice: number; lineTotal: number }[];
    }
  | { ok: false; errors: string[] };

export async function quoteAction(input: unknown): Promise<QuoteView> {
  const parsed = quoteSchema.safeParse(input);
  if (!parsed.success) return { ok: false, errors: ["Panier invalide."] };
  const user = await getCurrentUser();
  const phone = parsed.data.customerPhone ? normalizePhone(parsed.data.customerPhone) : null;
  const r = await quoteCart({ ...parsed.data, customerPhone: phone, userId: user?.id });
  if (!r.ok) return r;
  return {
    ok: true,
    subtotal: r.quote.subtotal,
    discount: r.quote.discount,
    loyaltyDiscount: r.quote.loyaltyDiscount,
    loyaltyPointsUsed: r.quote.loyaltyPointsUsed,
    deliveryFee: r.quote.deliveryFee,
    total: r.quote.total,
    promoApplied: r.quote.promo?.code ?? null,
    warnings: r.warnings,
    lines: r.quote.lines.map((l) => ({ productId: l.productId, unitPrice: l.unitPrice, lineTotal: l.lineTotal })),
  };
}

const orderSchema = quoteSchema.extend({
  idempotencyKey: z.string().min(16).max(64),
  customerName: z.string().trim().min(2, "Indique ton nom.").max(80),
  customerPhone: z.string().trim().min(8).max(30),
  addressText: z.string().trim().max(200).nullable(),
  landmark: z.string().trim().max(200).nullable(),
  note: z.string().trim().max(500).nullable(),
  paymentMethod: z.enum(["MTN_MOMO", "MOOV_MONEY", "CARD", "CASH_ON_DELIVERY"]),
  saveAddressLabel: z.string().trim().max(40).nullable().optional(),
});

export type PlaceOrderResult = { ok: true; trackingToken: string } | { ok: false; errors: string[] };

export async function placeOrderAction(input: unknown): Promise<PlaceOrderResult> {
  const parsed = orderSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, errors: parsed.error.issues.map((i) => (i.message.length < 80 ? i.message : "Formulaire incomplet.")) };
  }
  const d = parsed.data;
  const phone = normalizePhone(d.customerPhone);
  if (!phone) return { ok: false, errors: ["Numéro de téléphone invalide (ex. : 01 97 00 00 00)."] };
  const user = await getCurrentUser();
  const r = await createOrder({
    idempotencyKey: d.idempotencyKey,
    lines: d.lines,
    fulfillment: d.fulfillment,
    zoneId: d.fulfillment === "DELIVERY" ? d.zoneId : null,
    addressText: d.addressText || null,
    landmark: d.landmark || null,
    customerName: d.customerName,
    customerPhone: phone,
    note: d.note || null,
    promoCode: d.promoCode || null,
    paymentMethod: d.paymentMethod,
    userId: user?.id ?? null,
    usePoints: Boolean(user && d.usePoints),
    saveAddressLabel: user ? d.saveAddressLabel || null : null,
  });
  if (!r.ok) return r;
  return { ok: true, trackingToken: r.trackingToken };
}

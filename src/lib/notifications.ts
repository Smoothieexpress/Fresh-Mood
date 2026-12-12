import "server-only";
import { db } from "./db";
import { fcfa } from "./format";
import { getSettings } from "./settings";
import { sendSms } from "./sms";
import type { OrderStatus } from "@/generated/prisma/enums";

const SITE = () => process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

/** Enregistre puis envoie un SMS. Ne lève jamais d'erreur : un SMS raté ne doit pas bloquer une commande. */
export async function notify(params: { to: string; template: string; body: string; userId?: string | null; orderId?: string | null }) {
  try {
    const n = await db.notification.create({
      data: { to: params.to, template: params.template, body: params.template === "password.reset" ? params.body.replace(/\d{6}/, "••••••") : params.body, userId: params.userId ?? null, orderId: params.orderId ?? null },
    });
    const r = await sendSms(params.to, params.body);
    await db.notification.update({
      where: { id: n.id },
      data: {
        ...(params.template === "password.reset" ? { body: params.body.replace(/\d{6}/, "••••••") } : {}), status: r.status, provider: r.provider, providerRef: r.providerRef, error: r.error, sentAt: r.status === "SENT" ? new Date() : null },
    });
    return r.status;
  } catch (e) {
    console.error("notification", e);
    return "FAILED" as const;
  }
}

/** Texte du SMS envoyé au client pour chaque étape (null = pas de SMS pour ce statut). */
export function orderStatusSms(o: { code: string; total: number; fulfillment: "DELIVERY" | "PICKUP"; trackingUrl: string; pointsEarned?: number }, status: OrderStatus | "PLACED"): string | null {
  const head = `Fresh Mood : commande ${o.code}`;
  switch (status) {
    case "PLACED":
      return `${head} reçue (${fcfa(o.total)}). Suis-la ici : ${o.trackingUrl}`;
    case "CONFIRMED":
      return `${head} confirmée. On s'en occupe !`;
    case "READY":
      return o.fulfillment === "PICKUP" ? `${head} prête. Tu peux venir la récupérer.` : null;
    case "OUT_FOR_DELIVERY":
      return `${head} en route ! Le livreur t'appelle à l'arrivée.`;
    case "DELIVERED":
      return `${head} livrée. Bon appétit !${o.pointsEarned ? ` +${o.pointsEarned} points fidélité.` : ""}`;
    case "CANCELLED":
      return `${head} annulée. Une question ? Réponds-nous sur WhatsApp.`;
    default:
      return null;
  }
}

async function orderSmsEnabled() {
  const s = await getSettings();
  return s.smsOrderUpdates === "true";
}

export async function onOrderPlaced(orderId: string) {
  if (!(await orderSmsEnabled())) return;
  const o = await db.order.findUnique({ where: { id: orderId } });
  if (!o) return;
  const body = orderStatusSms({ ...o, trackingUrl: `${SITE()}/suivi/${o.trackingToken}` }, "PLACED");
  if (body) await notify({ to: o.customerPhone, template: "order.placed", body, userId: o.userId, orderId: o.id });
}

export async function onStatusChanged(orderId: string, to: OrderStatus) {
  if (!(await orderSmsEnabled())) return;
  const o = await db.order.findUnique({ where: { id: orderId } });
  if (!o) return;
  const earned = to === "DELIVERED"
    ? (await db.loyaltyTransaction.aggregate({ where: { orderId, reason: "order.earned" }, _sum: { points: true } }))._sum.points ?? 0
    : 0;
  const body = orderStatusSms({ ...o, trackingUrl: `${SITE()}/suivi/${o.trackingToken}`, pointsEarned: earned }, to);
  if (body) await notify({ to: o.customerPhone, template: `order.${to.toLowerCase()}`, body, userId: o.userId, orderId: o.id });
}

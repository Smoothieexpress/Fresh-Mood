import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { db } from "./db";
import { verifyKkiapayTransaction } from "./kkiapay";
import { notify } from "./notifications";
import { fcfa } from "./format";

export type ConfirmResult = { ok: true; already?: boolean } | { ok: false; error: string };

/**
 * Confirme un paiement KKiaPay pour une commande : vérification serveur (statut + montant),
 * transaction utilisable une seule fois, puis la commande passe « en attente de confirmation ».
 */
export async function confirmKkiapayPayment(orderId: string, transactionId: string, actorId: string | null): Promise<ConfirmResult> {
  const order = await db.order.findUnique({ where: { id: orderId }, include: { payments: true } });
  if (!order) return { ok: false, error: "Commande introuvable." };
  if (order.payments.some((p) => p.status === "SUCCEEDED")) return { ok: true, already: true };
  const pending = order.payments.find((p) => p.status === "PENDING" && p.provider === "kkiapay");
  if (!pending) return { ok: false, error: "Aucun paiement en ligne en attente pour cette commande." };
  if (order.status !== "PAYMENT_PENDING") return { ok: false, error: "Cette commande n'attend plus de paiement." };

  const reused = await db.payment.findFirst({ where: { provider: "kkiapay", providerRef: transactionId, status: "SUCCEEDED" } });
  if (reused) return { ok: false, error: "Cette transaction a déjà servi pour une autre commande." };

  const check = await verifyKkiapayTransaction(transactionId, pending.amount, pending.reference);
  if (!check.ok) {
    await db.payment.update({ where: { id: pending.id }, data: { rawEvent: (check.raw ?? { error: check.reason }) as Prisma.InputJsonValue } }).catch(() => {});
    return { ok: false, error: check.reason };
  }

  const done = await db.$transaction(async (tx) => {
    const claimed = await tx.payment.updateMany({
      where: { id: pending.id, status: "PENDING" },
      data: { status: "SUCCEEDED", providerRef: transactionId, rawEvent: check.raw as Prisma.InputJsonValue },
    });
    if (claimed.count !== 1) return false;
    const moved = await tx.order.updateMany({ where: { id: order.id, status: "PAYMENT_PENDING" }, data: { status: "PENDING_CONFIRMATION" } });
    if (moved.count === 1) {
      await tx.orderStatusHistory.create({ data: { orderId: order.id, status: "PENDING_CONFIRMATION", note: `Paiement en ligne vérifié auprès de KKiaPay (${transactionId})`, changedById: actorId } });
    }
    return true;
  });
  if (!done) return { ok: true, already: true };
  await notify({
    to: order.customerPhone, template: "payment.succeeded", userId: order.userId, orderId: order.id,
    body: `Fresh Mood : paiement de ${fcfa(pending.amount)} reçu pour la commande ${order.code}. Merci ! Nous la confirmons très vite.`,
  });
  return { ok: true };
}

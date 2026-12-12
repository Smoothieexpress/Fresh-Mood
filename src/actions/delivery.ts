"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { audit, requirePermission } from "@/lib/auth";
import { db } from "@/lib/db";
import { changeOrderStatus } from "@/lib/orders";

/** Affecter (ou retirer) un livreur à une commande en livraison. */
export async function assignCourierAction(form: FormData) {
  const user = await requirePermission("deliveries.assign");
  const orderId = z.string().min(1).max(40).parse(form.get("orderId"));
  const courierId = String(form.get("courierId") ?? "");
  const back = String(form.get("back") ?? `/admin/commandes/${orderId}`);
  if (courierId) {
    const courier = await db.user.findFirst({ where: { id: courierId, role: "COURIER", isActive: true } });
    if (!courier) redirect(`${back}?erreur=${encodeURIComponent("Livreur introuvable.")}`);
  }
  await db.order.updateMany({
    where: { id: orderId, fulfillment: "DELIVERY", status: { notIn: ["DELIVERED", "CANCELLED", "REFUNDED"] } },
    data: { courierId: courierId || null, assignedAt: courierId ? new Date() : null },
  });
  await audit(user.id, "order.courier", "order", orderId, { courierId: courierId || null });
  revalidatePath("/admin", "layout");
  redirect(back);
}

/** Le livreur ne peut agir que sur SES commandes, et seulement « parti » puis « livrée ». */
export async function courierUpdateAction(form: FormData) {
  const user = await requirePermission("deliveries.own");
  const orderId = z.string().min(1).max(40).parse(form.get("orderId"));
  const to = z.enum(["OUT_FOR_DELIVERY", "DELIVERED"]).parse(form.get("to"));
  const order = await db.order.findFirst({ where: { id: orderId, courierId: user.id } });
  if (!order) redirect(`/admin/livraisons?erreur=${encodeURIComponent("Cette commande ne t'est pas affectée.")}`);
  const res = await changeOrderStatus({ orderId, to, userId: user.id, note: to === "DELIVERED" ? "Remise par le livreur" : "Départ du livreur" });
  if (res.ok) await audit(user.id, "order.status", "order", orderId, { to, by: "courier" });
  revalidatePath("/admin/livraisons");
  if (!res.ok) redirect(`/admin/livraisons?erreur=${encodeURIComponent(res.error)}`);
}

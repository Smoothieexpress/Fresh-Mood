"use server";

import { randomInt } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import type { SubscriptionStatus } from "@/generated/prisma/enums";
import { audit, getCurrentUser, requirePermission, requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { fcfa, slugify } from "@/lib/format";
import { notify } from "@/lib/notifications";
import { getSettings } from "@/lib/settings";
import {
  SUB_STATUS_LABELS, addDays, allowedSubTransitions, beninDay, deliverySchedule, earliestStart, formatDay, parseBeninDate, planDeliveries,
} from "@/lib/subscriptions";

const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const subCode = () => "AB-" + Array.from({ length: 6 }, () => ALPHABET[randomInt(ALPHABET.length)]).join("");
const fail = (back: string, msg: string): never => redirect(`${back}?erreur=${encodeURIComponent(msg)}`);

export type SubscribeState = { error?: string } | undefined;

const subscribeSchema = z.object({
  planId: z.string().min(1).max(40),
  startDate: z.string().max(10),
  weekdays: z.array(z.coerce.number().int().min(1).max(7)).min(1, "Choisis tes jours de livraison.").max(7),
  slot: z.enum(["midi", "soir"]),
  mode: z.enum(["delivery", "pickup"]),
  zoneId: z.string().max(40).optional(),
  addressText: z.string().trim().max(200).optional(),
  landmark: z.string().trim().max(200).optional(),
  note: z.string().trim().max(300).optional(),
});

/** Souscription : prix et calendrier calculés côté serveur, statut « en attente de paiement ». */
export async function subscribeAction(_prev: SubscribeState, form: FormData): Promise<SubscribeState> {
  const user = await getCurrentUser();
  if (!user) return { error: "Connecte-toi pour t'abonner." };
  const parsed = subscribeSchema.safeParse({
    planId: form.get("planId"), startDate: form.get("startDate"), weekdays: form.getAll("weekdays"),
    slot: form.get("slot"), mode: form.get("mode"), zoneId: form.get("zoneId") || undefined,
    addressText: form.get("addressText") || undefined, landmark: form.get("landmark") || undefined, note: form.get("note") || undefined,
  });
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const input = parsed.data;
  const plan = await db.subscriptionPlan.findFirst({ where: { id: input.planId, isActive: true } });
  if (!plan) return { error: "Cette formule n'est plus disponible." };
  const weekdays = [...new Set(input.weekdays)].sort();
  if (weekdays.length !== plan.daysPerWeek) return { error: `Choisis exactement ${plan.daysPerWeek} jour(s) de livraison par semaine.` };
  const start = parseBeninDate(input.startDate);
  if (!start) return { error: "Date de début invalide." };
  if (start < earliestStart(new Date())) return { error: `Le premier jour possible est le ${formatDay(earliestStart(new Date()))}.` };
  if (start > addDays(beninDay(new Date()), 60)) return { error: "La date de début doit être dans les 60 prochains jours." };

  let zoneId: string | null = null;
  let addressText = "Retrait sur place";
  if (input.mode === "delivery") {
    const zone = input.zoneId ? await db.deliveryZone.findFirst({ where: { id: input.zoneId, isActive: true } }) : null;
    if (!zone) return { error: "Choisis ta zone de livraison." };
    if (!input.addressText || input.addressText.length < 5) return { error: "Indique ton adresse de livraison." };
    zoneId = zone.id;
    addressText = input.addressText;
  } else {
    const settings = await getSettings();
    if (settings.pickupEnabled !== "true") return { error: "Le retrait sur place n'est pas disponible." };
  }

  const total = planDeliveries(plan);
  const days = deliverySchedule(start, weekdays, total);
  const open = await db.subscription.count({ where: { userId: user.id, status: "PENDING_PAYMENT" } });
  if (open >= 2) return { error: "Tu as déjà des abonnements en attente de paiement. Contacte-nous pour les finaliser." };

  let code = subCode();
  for (let i = 0; i < 5 && (await db.subscription.findUnique({ where: { code } })); i++) code = subCode();
  const sub = await db.subscription.create({
    data: {
      code, userId: user.id, planId: plan.id, planName: plan.name, status: "PENDING_PAYMENT",
      startDate: days[0] ?? start, weekdays, slot: input.slot, zoneId, addressText,
      landmark: input.landmark || null, note: input.note || null, price: plan.price, totalDeliveries: total,
      deliveries: { create: days.map((date) => ({ date })) },
    },
  });
  await audit(user.id, "subscription.create", "subscription", sub.id, { plan: plan.slug, price: plan.price });
  await notify({
    to: user.phone, template: "subscription.created", userId: user.id,
    body: `Fresh Mood : abonnement ${sub.code} (${plan.name}) enregistré, ${fcfa(plan.price)}. Il démarre après réception du paiement. Nous te contactons.`,
  });
  redirect(`/compte/abonnements/${sub.code}`);
}

async function ownSub(code: string, userId: string) {
  return db.subscription.findFirst({ where: { code, userId }, include: { deliveries: true } });
}

/** Le client reporte une livraison : elle est ajoutée à la fin du programme. */
export async function postponeDeliveryAction(form: FormData) {
  const user = await requireUser();
  const code = z.string().max(20).parse(form.get("code"));
  const deliveryId = z.string().max(40).parse(form.get("deliveryId"));
  const back = `/compte/abonnements/${code}`;
  const sub = await ownSub(code, user.id);
  if (!sub || !["ACTIVE", "PENDING_PAYMENT"].includes(sub.status)) fail(back, "Cet abonnement ne peut pas être modifié.");
  const d = sub!.deliveries.find((x) => x.id === deliveryId && x.status === "SCHEDULED");
  if (!d) fail(back, "Livraison introuvable.");
  if (d!.date < earliestStart(new Date())) fail(back, "Trop tard pour reporter cette livraison (48 h minimum). Écris-nous sur WhatsApp.");
  const skippedCount = sub!.deliveries.filter((x) => x.status === "SKIPPED").length;
  if (skippedCount >= Math.max(2, Math.ceil(sub!.totalDeliveries / 4))) fail(back, "Nombre maximum de reports atteint pour ce programme.");
  const last = sub!.deliveries.reduce((m, x) => (x.date > m ? x.date : m), d!.date);
  const [next] = deliverySchedule(addDays(last, 1), sub!.weekdays, 1, sub!.deliveries.map((x) => x.date));
  await db.$transaction([
    db.subscriptionDelivery.update({ where: { id: d!.id }, data: { status: "SKIPPED" } }),
    db.subscriptionDelivery.create({ data: { subscriptionId: sub!.id, date: next } }),
  ]);
  revalidatePath(back);
  redirect(back);
}

export async function cancelPendingSubscriptionAction(form: FormData) {
  const user = await requireUser();
  const code = z.string().max(20).parse(form.get("code"));
  await db.subscription.updateMany({ where: { code, userId: user.id, status: "PENDING_PAYMENT" }, data: { status: "CANCELLED" } });
  revalidatePath("/compte");
  redirect(`/compte/abonnements/${code}`);
}

// ───────────── Administration ─────────────

const planSchema = z.object({
  name: z.string().trim().min(3, "Nom trop court.").max(80),
  description: z.string().trim().max(600).optional(),
  categoryId: z.string().max(40).optional(),
  mealsPerDay: z.coerce.number().int().min(1).max(5),
  daysPerWeek: z.coerce.number().int().min(1, "Jours par semaine : 1 à 7.").max(7, "Jours par semaine : 1 à 7."),
  weeks: z.coerce.number().int().min(1).max(12, "12 semaines maximum."),
  price: z.coerce.number().int().min(100, "Prix invalide.").max(10_000_000),
  position: z.coerce.number().int().min(0).max(999),
});

export async function savePlanAction(form: FormData) {
  const user = await requirePermission("subscriptions.manage");
  const id = String(form.get("id") ?? "");
  const back = "/admin/abonnements/formules";
  const parsed = planSchema.safeParse({
    name: form.get("name"), description: form.get("description") || undefined, categoryId: form.get("categoryId") || undefined,
    mealsPerDay: form.get("mealsPerDay"), daysPerWeek: form.get("daysPerWeek"), weeks: form.get("weeks"), price: form.get("price"), position: form.get("position") || 0,
  });
  if (!parsed.success) fail(back, parsed.error!.issues[0].message);
  const data = { ...parsed.data!, description: parsed.data!.description ?? null, categoryId: parsed.data!.categoryId ?? null, isActive: form.get("isActive") === "on" || !id };
  let plan;
  if (id) {
    plan = await db.subscriptionPlan.update({ where: { id }, data });
  } else {
    let slug = slugify(data.name) || "formule";
    if (await db.subscriptionPlan.findUnique({ where: { slug } })) slug = `${slug}-${randomInt(1000, 9999)}`;
    plan = await db.subscriptionPlan.create({ data: { ...data, slug } });
  }
  await audit(user.id, id ? "plan.update" : "plan.create", "subscriptionPlan", plan.id, data);
  revalidatePath("/programmes", "layout");
  revalidatePath(back);
  redirect(back);
}

export async function setSubscriptionStatusAction(form: FormData) {
  const user = await requirePermission("subscriptions.manage");
  const id = z.string().max(40).parse(form.get("id"));
  const to = z.enum(["ACTIVE", "PAUSED", "CANCELLED", "COMPLETED"]).parse(form.get("to")) as SubscriptionStatus;
  const back = `/admin/abonnements/${id}`;
  const sub = await db.subscription.findUnique({ where: { id }, include: { deliveries: true, user: { select: { phone: true } } } });
  if (!sub) fail("/admin/abonnements", "Abonnement introuvable.");
  if (!allowedSubTransitions(sub!.status).includes(to)) fail(back, "Changement de statut non autorisé.");
  const s = sub!;
  const firstPossible = earliestStart(new Date());

  await db.$transaction(async (tx) => {
    const claimed = await tx.subscription.updateMany({ where: { id, status: s.status }, data: { status: to, pausedAt: to === "PAUSED" ? new Date() : null } });
    if (claimed.count !== 1) return;
    const future = s.deliveries.filter((d) => d.status === "SCHEDULED" && d.date >= beninDay(addDays(new Date(), 1)));
    if (to === "PAUSED" || to === "CANCELLED" || to === "COMPLETED") {
      // Les livraisons à venir sont retirées ; à la reprise on recalcule ce qui reste dû.
      await tx.subscriptionDelivery.deleteMany({ where: { id: { in: future.map((d) => d.id) } } });
    }
    if (to === "ACTIVE") {
      const kept = await tx.subscriptionDelivery.findMany({ where: { subscriptionId: id } });
      // Paiement reçu : si la date de début est passée, on repart du premier jour possible.
      const stale = kept.filter((d) => d.status === "SCHEDULED" && d.date < firstPossible);
      if (s.status === "PENDING_PAYMENT" && stale.length) await tx.subscriptionDelivery.deleteMany({ where: { id: { in: stale.map((d) => d.id) } } });
      const remaining = await tx.subscriptionDelivery.findMany({ where: { subscriptionId: id } });
      const due = s.totalDeliveries - remaining.filter((d) => d.status !== "SKIPPED").length;
      if (due > 0) {
        const lastScheduled = remaining.filter((d) => d.status === "SCHEDULED").reduce<Date | null>((m, d) => (!m || d.date > m ? d.date : m), null);
        const from = lastScheduled && lastScheduled >= firstPossible ? addDays(lastScheduled, 1) : firstPossible;
        const days = deliverySchedule(from, s.weekdays, due, remaining.map((d) => d.date));
        await tx.subscriptionDelivery.createMany({ data: days.map((date) => ({ subscriptionId: id, date })) });
      }
    }
  });
  await audit(user.id, "subscription.status", "subscription", id, { from: s.status, to });
  if (to === "ACTIVE") {
    const first = await db.subscriptionDelivery.findFirst({ where: { subscriptionId: id, status: "SCHEDULED" }, orderBy: { date: "asc" } });
    await notify({
      to: s.user.phone, template: "subscription.active", userId: s.userId,
      body: `Fresh Mood : ton abonnement ${s.code} est ${s.status === "PAUSED" ? "repris" : "actif"} !${first ? ` Prochaine livraison : ${formatDay(first.date)}.` : ""}`,
    });
  } else if (to === "PAUSED" || to === "CANCELLED") {
    await notify({ to: s.user.phone, template: `subscription.${to.toLowerCase()}`, userId: s.userId, body: `Fresh Mood : ton abonnement ${s.code} est ${SUB_STATUS_LABELS[to].toLowerCase()}.` });
  }
  revalidatePath("/admin/abonnements", "layout");
  redirect(back);
}

export async function markSubscriptionDeliveryAction(form: FormData) {
  const user = await requirePermission("subscriptions.manage");
  const deliveryId = z.string().max(40).parse(form.get("deliveryId"));
  const to = z.enum(["DELIVERED", "SCHEDULED"]).parse(form.get("to"));
  const back = String(form.get("back") ?? "/admin/abonnements");
  const d = await db.subscriptionDelivery.findUnique({ where: { id: deliveryId }, include: { subscription: { select: { id: true, status: true, totalDeliveries: true } } } });
  if (!d || d.status === "SKIPPED" || !["ACTIVE", "COMPLETED"].includes(d.subscription.status)) fail(back, "Livraison non modifiable.");
  await db.subscriptionDelivery.update({ where: { id: deliveryId }, data: { status: to } });
  const delivered = await db.subscriptionDelivery.count({ where: { subscriptionId: d!.subscription.id, status: "DELIVERED" } });
  if (d!.subscription.status === "ACTIVE" && delivered >= d!.subscription.totalDeliveries) {
    await db.subscription.update({ where: { id: d!.subscription.id }, data: { status: "COMPLETED" } });
  } else if (d!.subscription.status === "COMPLETED" && delivered < d!.subscription.totalDeliveries) {
    await db.subscription.update({ where: { id: d!.subscription.id }, data: { status: "ACTIVE" } });
  }
  await audit(user.id, "subscription.delivery", "subscriptionDelivery", deliveryId, { to });
  revalidatePath("/admin/abonnements", "layout");
  redirect(back);
}

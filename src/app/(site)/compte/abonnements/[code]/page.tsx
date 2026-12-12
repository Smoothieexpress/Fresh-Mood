import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cancelPendingSubscriptionAction, postponeDeliveryAction } from "@/actions/subscriptions";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { fcfa } from "@/lib/format";
import { SLOTS, SUB_STATUS_LABELS, WEEKDAYS, earliestStart, formatDay } from "@/lib/subscriptions";

export const metadata: Metadata = { title: "Mon abonnement", robots: { index: false } };

const DSTATUS = { SCHEDULED: "Prévue", DELIVERED: "Livrée", SKIPPED: "Reportée" } as const;

export default async function MySubscription({ params, searchParams }: { params: Promise<{ code: string }>; searchParams: Promise<{ erreur?: string }> }) {
  const { code } = await params;
  const user = await requireUser(`/compte/abonnements/${code}`);
  const sp = await searchParams;
  const sub = await db.subscription.findFirst({
    where: { code, userId: user.id },
    include: { deliveries: { orderBy: { date: "asc" } }, zone: { select: { name: true } } },
  });
  if (!sub) notFound();
  const limit = earliestStart(new Date());
  const canPostpone = sub.status === "ACTIVE" || sub.status === "PENDING_PAYMENT";
  const delivered = sub.deliveries.filter((d) => d.status === "DELIVERED").length;
  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <Link href="/compte#abonnements" className="text-sm font-semibold text-mint-800 hover:underline">← Mon compte</Link>
      <h1 className="mt-3 text-3xl font-extrabold">{sub.planName}</h1>
      <p className="mt-1 text-muted">Abonnement {sub.code} · <strong>{SUB_STATUS_LABELS[sub.status]}</strong></p>
      {sp.erreur && <p role="alert" className="mt-4 rounded-xl bg-red-50 p-3 text-sm font-semibold text-red-800">{sp.erreur}</p>}
      {sub.status === "PENDING_PAYMENT" && (
        <div className="mt-5 rounded-2xl bg-sun-100 p-4">
          <p className="font-bold">En attente de paiement : {fcfa(sub.price)}</p>
          <p className="mt-1 text-sm">Fresh Mood te contacte pour le règlement. Les dates ci-dessous seront recalculées si le paiement arrive après la date de début.</p>
          <form action={cancelPendingSubscriptionAction} className="mt-3">
            <input type="hidden" name="code" value={sub.code} />
            <button className="rounded-xl border border-red-300 px-4 py-2 text-sm font-bold text-red-800">Annuler cette demande</button>
          </form>
        </div>
      )}
      <dl className="mt-6 grid gap-3 rounded-3xl bg-mint-50 p-5 text-sm sm:grid-cols-2">
        <div><dt className="text-muted">Jours</dt><dd className="font-semibold">{sub.weekdays.map((w) => WEEKDAYS[w - 1]).join(", ")}</dd></div>
        <div><dt className="text-muted">Créneau</dt><dd className="font-semibold">{SLOTS[sub.slot as keyof typeof SLOTS] ?? sub.slot}</dd></div>
        <div><dt className="text-muted">Lieu</dt><dd className="font-semibold">{sub.zone ? `${sub.zone.name} · ` : ""}{sub.addressText}{sub.landmark ? ` (${sub.landmark})` : ""}</dd></div>
        <div><dt className="text-muted">Avancement</dt><dd className="font-semibold">{delivered} / {sub.totalDeliveries} livraison(s)</dd></div>
      </dl>
      <h2 className="mt-8 text-xl font-bold">Calendrier</h2>
      <p className="text-sm text-muted">Tu peux reporter une livraison jusqu&apos;à 48 h avant : elle est ajoutée à la fin du programme.</p>
      <ul className="mt-3 flex flex-col divide-y divide-mint-50 rounded-3xl border border-mint-100 bg-white">
        {sub.deliveries.map((d) => (
          <li key={d.id} className={`flex flex-wrap items-center justify-between gap-2 px-5 py-3 ${d.status === "SKIPPED" ? "text-muted line-through" : ""}`}>
            <span className="first-letter:uppercase">{formatDay(d.date)}</span>
            <span className="flex items-center gap-3 text-sm">
              <span className={d.status === "DELIVERED" ? "font-bold text-mint-800" : ""}>{DSTATUS[d.status]}</span>
              {canPostpone && d.status === "SCHEDULED" && d.date >= limit && (
                <form action={postponeDeliveryAction}>
                  <input type="hidden" name="code" value={sub.code} /><input type="hidden" name="deliveryId" value={d.id} />
                  <button className="rounded-lg border border-mint-200 px-3 py-1 font-semibold hover:bg-mint-50">Reporter</button>
                </form>
              )}
            </span>
          </li>
        ))}
      </ul>
      <p className="mt-6 text-sm text-muted">Une question, une pause à demander ? Écris-nous sur WhatsApp en donnant le code {sub.code}.</p>
    </div>
  );
}

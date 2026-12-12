import Link from "next/link";
import { notFound } from "next/navigation";
import { markSubscriptionDeliveryAction, setSubscriptionStatusAction } from "@/actions/subscriptions";
import { ErrorBanner, PageHeader, Panel } from "@/components/admin/ui";
import type { SubscriptionStatus } from "@/generated/prisma/enums";
import { requirePermission } from "@/lib/auth";
import { db } from "@/lib/db";
import { fcfa, formatDateTime } from "@/lib/format";
import { SLOTS, SUB_STATUS_LABELS, WEEKDAYS, allowedSubTransitions, beninDay, formatDay } from "@/lib/subscriptions";

const LABELS: Partial<Record<SubscriptionStatus, string>> = { ACTIVE: "Activer (paiement reçu) / reprendre", PAUSED: "Mettre en pause", COMPLETED: "Clôturer", CANCELLED: "Annuler" };

export default async function AdminSubscription({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ erreur?: string }> }) {
  await requirePermission("subscriptions.manage");
  const { id } = await params;
  const sp = await searchParams;
  const sub = await db.subscription.findUnique({ where: { id }, include: { user: { select: { id: true, name: true, phone: true } }, zone: { select: { name: true } }, deliveries: { orderBy: { date: "asc" } } } });
  if (!sub) notFound();
  const today = beninDay(new Date());
  const back = `/admin/abonnements/${sub.id}`;
  const delivered = sub.deliveries.filter((d) => d.status === "DELIVERED").length;
  return (
    <div className="flex flex-col gap-5">
      <Link href="/admin/abonnements" className="text-sm font-semibold text-mint-800 hover:underline">← Abonnements</Link>
      <PageHeader title={`Abonnement ${sub.code}`} sub={`${sub.planName} · ${fcfa(sub.price)} · créé le ${formatDateTime(sub.createdAt)}`} action={<span className="rounded-full bg-mint-100 px-4 py-2 font-bold">{SUB_STATUS_LABELS[sub.status]}</span>} />
      <ErrorBanner message={sp.erreur} />
      {allowedSubTransitions(sub.status).length > 0 && (
        <Panel title="Actions">
          <div className="flex flex-wrap gap-2">
            {allowedSubTransitions(sub.status).map((to) => (
              <form key={to} action={setSubscriptionStatusAction}>
                <input type="hidden" name="id" value={sub.id} /><input type="hidden" name="to" value={to} />
                <button className={`rounded-xl px-4 py-2.5 font-bold ${to === "CANCELLED" ? "border border-red-300 text-red-800" : "bg-mint-700 text-white"}`}>{LABELS[to]}</button>
              </form>
            ))}
          </div>
          {sub.status === "PENDING_PAYMENT" && <p className="mt-3 text-sm text-muted">N&apos;active qu&apos;après avoir réellement reçu le paiement. Si la date de début est passée, le calendrier repart du premier jour possible.</p>}
          {sub.status === "PAUSED" && <p className="mt-3 text-sm text-muted">À la reprise, les livraisons restantes sont reprogrammées à partir de J+2.</p>}
        </Panel>
      )}
      <div className="grid gap-5 lg:grid-cols-2">
        <Panel title="Client">
          <p className="font-bold">{sub.user.name}</p>
          <p><a href={`tel:${sub.user.phone}`} className="underline">{sub.user.phone}</a></p>
          <p className="mt-2 text-sm">{sub.zone ? `${sub.zone.name} · ` : ""}{sub.addressText}{sub.landmark ? ` (${sub.landmark})` : ""}</p>
          <p className="text-sm">{sub.weekdays.map((w) => WEEKDAYS[w - 1]).join(", ")} · {SLOTS[sub.slot as keyof typeof SLOTS] ?? sub.slot}</p>
          {sub.note && <p className="mt-2 rounded-lg bg-sun-100 p-2 text-sm">Note : {sub.note}</p>}
        </Panel>
        <Panel title={`Livraisons (${delivered}/${sub.totalDeliveries})`}>
          <ul className="flex flex-col divide-y divide-mint-50 text-sm">
            {sub.deliveries.map((d) => (
              <li key={d.id} className={`flex items-center justify-between gap-2 py-2 ${d.status === "SKIPPED" ? "text-muted line-through" : ""}`}>
                <span className="first-letter:uppercase">{formatDay(d.date)}</span>
                {d.status !== "SKIPPED" && ["ACTIVE", "COMPLETED"].includes(sub.status) && d.date <= today ? (
                  <form action={markSubscriptionDeliveryAction}>
                    <input type="hidden" name="deliveryId" value={d.id} /><input type="hidden" name="back" value={back} />
                    <input type="hidden" name="to" value={d.status === "DELIVERED" ? "SCHEDULED" : "DELIVERED"} />
                    <button className="rounded-lg border border-mint-200 px-2.5 py-1 font-semibold">{d.status === "DELIVERED" ? "Livrée ✓" : "Marquer livrée"}</button>
                  </form>
                ) : <span>{d.status === "SKIPPED" ? "Reportée" : d.status === "DELIVERED" ? "Livrée" : "Prévue"}</span>}
              </li>
            ))}
          </ul>
        </Panel>
      </div>
    </div>
  );
}

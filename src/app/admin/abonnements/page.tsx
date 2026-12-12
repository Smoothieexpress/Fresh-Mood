import Link from "next/link";
import { markSubscriptionDeliveryAction } from "@/actions/subscriptions";
import { ErrorBanner, PageHeader, Panel } from "@/components/admin/ui";
import type { SubscriptionStatus } from "@/generated/prisma/enums";
import { requirePermission } from "@/lib/auth";
import { db } from "@/lib/db";
import { fcfa, formatDateTime } from "@/lib/format";
import { SLOTS, SUB_STATUS_LABELS, addDays, beninDay, formatDay } from "@/lib/subscriptions";

export const metadata = { title: "Abonnements" };

const TONE: Record<SubscriptionStatus, string> = {
  PENDING_PAYMENT: "bg-sun-100", ACTIVE: "bg-mint-100 text-mint-900", PAUSED: "bg-slate-100", CANCELLED: "bg-red-50 text-red-800", COMPLETED: "bg-slate-100",
};

export default async function AdminSubscriptions({ searchParams }: { searchParams: Promise<{ erreur?: string; statut?: string; jour?: string }> }) {
  await requirePermission("subscriptions.manage");
  const sp = await searchParams;
  const status = (Object.keys(SUB_STATUS_LABELS) as SubscriptionStatus[]).includes(sp.statut as SubscriptionStatus) ? (sp.statut as SubscriptionStatus) : undefined;
  const day = beninDay(sp.jour === "demain" ? addDays(new Date(), 1) : new Date());
  const [subs, todays, plans] = await Promise.all([
    db.subscription.findMany({ where: status ? { status } : { status: { in: ["PENDING_PAYMENT", "ACTIVE", "PAUSED"] } }, orderBy: { createdAt: "desc" }, take: 200, include: { user: { select: { name: true, phone: true } } } }),
    db.subscriptionDelivery.findMany({
      where: { date: day, status: { in: ["SCHEDULED", "DELIVERED"] }, subscription: { status: { in: ["ACTIVE", "COMPLETED"] } } },
      include: { subscription: { include: { user: { select: { name: true, phone: true } }, zone: { select: { name: true } } } } },
      orderBy: { subscription: { slot: "asc" } },
    }),
    db.subscriptionPlan.count(),
  ]);
  const back = `/admin/abonnements${sp.jour === "demain" ? "?jour=demain" : ""}`;
  return (
    <div className="flex flex-col gap-5">
      <PageHeader title="Abonnements" sub={`${plans} formule(s)`} action={<Link href="/admin/abonnements/formules" className="rounded-xl bg-ink px-4 py-2.5 font-bold text-white">Gérer les formules →</Link>} />
      <ErrorBanner message={sp.erreur} />
      <Panel title={`Livraisons d'abonnés — ${formatDay(day)}`}>
        <div className="mb-3 flex gap-2 text-sm">
          <Link href="/admin/abonnements" className={`rounded-lg px-3 py-1.5 font-semibold ${sp.jour !== "demain" ? "bg-ink text-white" : "bg-mint-50"}`}>Aujourd&apos;hui</Link>
          <Link href="/admin/abonnements?jour=demain" className={`rounded-lg px-3 py-1.5 font-semibold ${sp.jour === "demain" ? "bg-ink text-white" : "bg-mint-50"}`}>Demain</Link>
        </div>
        {todays.length === 0 ? <p className="text-sm text-muted">Aucune livraison d&apos;abonné ce jour-là.</p> : (
          <ul className="flex flex-col divide-y divide-mint-50 text-sm">
            {todays.map((d) => (
              <li key={d.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                <span><Link href={`/admin/abonnements/${d.subscription.id}`} className="font-bold hover:underline">{d.subscription.code}</Link> · {d.subscription.planName} · {SLOTS[d.subscription.slot as keyof typeof SLOTS] ?? d.subscription.slot}<span className="block text-muted">{d.subscription.user.name} · {d.subscription.user.phone} · {d.subscription.zone?.name ? `${d.subscription.zone.name}, ` : ""}{d.subscription.addressText}{d.subscription.landmark ? ` (${d.subscription.landmark})` : ""}</span>{d.subscription.note && <span className="block rounded bg-sun-100 px-2">Note : {d.subscription.note}</span>}</span>
                <form action={markSubscriptionDeliveryAction}>
                  <input type="hidden" name="deliveryId" value={d.id} /><input type="hidden" name="back" value={back} />
                  <input type="hidden" name="to" value={d.status === "DELIVERED" ? "SCHEDULED" : "DELIVERED"} />
                  <button className={`rounded-lg px-3 py-1.5 font-bold ${d.status === "DELIVERED" ? "border border-mint-200" : "bg-mint-700 text-white"}`}>{d.status === "DELIVERED" ? "Livrée ✓ (annuler)" : "Marquer livrée"}</button>
                </form>
              </li>
            ))}
          </ul>
        )}
      </Panel>
      <Panel title="Abonnements">
        <div className="mb-3 flex flex-wrap gap-2 text-sm">
          <Link href="/admin/abonnements" className={`rounded-lg px-3 py-1.5 font-semibold ${!status ? "bg-ink text-white" : "bg-mint-50"}`}>En cours</Link>
          {(Object.keys(SUB_STATUS_LABELS) as SubscriptionStatus[]).map((s) => (
            <Link key={s} href={`/admin/abonnements?statut=${s}`} className={`rounded-lg px-3 py-1.5 font-semibold ${status === s ? "bg-ink text-white" : "bg-mint-50"}`}>{SUB_STATUS_LABELS[s]}</Link>
          ))}
        </div>
        {subs.length === 0 ? <p className="text-sm text-muted">Aucun abonnement.</p> : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-sm">
              <thead><tr className="text-left text-muted"><th className="py-2 pr-3">Code</th><th className="pr-3">Client</th><th className="pr-3">Formule</th><th className="pr-3">Montant</th><th className="pr-3">Créé le</th><th>Statut</th></tr></thead>
              <tbody>
                {subs.map((s) => (
                  <tr key={s.id} className="border-t border-mint-50">
                    <td className="py-2.5 pr-3"><Link href={`/admin/abonnements/${s.id}`} className="font-bold hover:underline">{s.code}</Link></td>
                    <td className="pr-3">{s.user.name}<span className="block text-xs text-muted">{s.user.phone}</span></td>
                    <td className="pr-3">{s.planName}</td>
                    <td className="pr-3">{fcfa(s.price)}</td>
                    <td className="pr-3">{formatDateTime(s.createdAt)}</td>
                    <td><span className={`rounded-full px-2.5 py-1 text-xs font-bold ${TONE[s.status]}`}>{SUB_STATUS_LABELS[s.status]}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
    </div>
  );
}

import Link from "next/link";
import { redirect } from "next/navigation";
import { AutoRefresh } from "@/components/AutoRefresh";
import { PageHeader, Panel } from "@/components/admin/ui";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { fcfa, formatDateTime } from "@/lib/format";
import { STATUS_LABELS, STATUS_TONE } from "@/lib/order-status";
import { resolvePeriod } from "@/lib/period";
import { can } from "@/lib/permissions";

export const metadata = { title: "Tableau de bord" };

export default async function Dashboard({ searchParams }: PageProps<"/admin">) {
  const user = await getCurrentUser();
  if (!user) redirect("/connexion?suite=/admin");
  if (!can(user.role, "dashboard.view")) redirect(can(user.role, "kitchen.view") ? "/admin/cuisine" : can(user.role, "deliveries.own") ? "/admin/livraisons" : "/admin/refuse");

  const sp = await searchParams;
  const period = resolvePeriod(sp);
  const inPeriod = { createdAt: { gte: period.from, lte: period.to } };
  const valid = { status: { notIn: ["CANCELLED", "REFUNDED"] as ("CANCELLED" | "REFUNDED")[] } };

  const [agg, byStatus, paid, customers, activeCustomers, unavailable, recent, top] = await Promise.all([
    db.order.aggregate({ where: { ...inPeriod, ...valid }, _sum: { total: true }, _count: true, _avg: { total: true } }),
    db.order.groupBy({ by: ["status"], where: inPeriod, _count: true }),
    db.payment.aggregate({ where: { status: "SUCCEEDED", updatedAt: { gte: period.from, lte: period.to } }, _sum: { amount: true } }),
    db.user.count({ where: { role: "CUSTOMER" } }),
    db.order.findMany({ where: inPeriod, distinct: ["customerPhone"], select: { customerPhone: true } }),
    db.product.findMany({ where: { isAvailable: false, isArchived: false }, select: { id: true, name: true }, take: 10 }),
    db.order.findMany({ orderBy: { createdAt: "desc" }, take: 8 }),
    db.orderItem.groupBy({
      by: ["productName"],
      where: { order: { ...inPeriod, ...valid } },
      _sum: { quantity: true, lineTotal: true },
      orderBy: { _sum: { quantity: "desc" } },
      take: 6,
    }),
  ]);
  const [activeSubs, pendingSubs, ingredients] = await Promise.all([
    db.subscription.count({ where: { status: "ACTIVE" } }),
    db.subscription.count({ where: { status: "PENDING_PAYMENT" } }),
    db.ingredient.findMany({ where: { isActive: true }, select: { id: true, name: true, stock: true, alertThreshold: true, unit: true } }),
  ]);
  const lowStock = ingredients.filter((i) => i.stock <= i.alertThreshold).slice(0, 8);
  const count = (s: string) => byStatus.find((b) => b.status === s)?._count ?? 0;
  const periods = [["jour", "Aujourd'hui"], ["semaine", "7 jours"], ["mois", "30 jours"]];

  return (
    <div className="flex flex-col gap-6">
      <AutoRefresh seconds={30} />
      <PageHeader
        title="Tableau de bord"
        sub={`${period.label} · chiffres calculés sur les commandes réelles`}
        action={
          <form className="flex flex-wrap items-center gap-2 rounded-xl bg-white p-1.5">
            {periods.map(([k, l]) => (
              <Link key={k} href={`/admin?periode=${k}`} className={`rounded-lg px-3 py-2 text-sm font-semibold ${period.key === k ? "bg-ink text-white" : "hover:bg-mint-50"}`}>{l}</Link>
            ))}
            <input type="hidden" name="periode" value="perso" />
            <label className="sr-only" htmlFor="du">Du</label>
            <input id="du" type="date" name="du" className="h-9 rounded-lg border border-mint-200 px-2 text-sm" />
            <label className="sr-only" htmlFor="au">Au</label>
            <input id="au" type="date" name="au" className="h-9 rounded-lg border border-mint-200 px-2 text-sm" />
            <button className="h-9 rounded-lg bg-mint-700 px-3 text-sm font-bold text-white">OK</button>
          </form>
        }
      />

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Kpi label="Chiffre d'affaires (commandes non annulées)" value={fcfa(agg._sum.total ?? 0)} />
        <Kpi label="Encaissé (paiements confirmés)" value={fcfa(paid._sum.amount ?? 0)} />
        <Kpi label="Commandes" value={String(agg._count)} />
        <Kpi label="Panier moyen" value={agg._count ? fcfa(Math.round(agg._avg.total ?? 0)) : "—"} />
        <Kpi label="À confirmer / paiement en attente" value={String(count("PENDING_CONFIRMATION") + count("PAYMENT_PENDING"))} tone="bg-sun-100" href="/admin/commandes?statut=a-traiter" />
        <Kpi label="En préparation" value={String(count("CONFIRMED") + count("PREPARING"))} href="/admin/cuisine" />
        <Kpi label="Livrées" value={String(count("DELIVERED"))} />
        <Kpi label="Clients (comptes / sur la période)" value={`${customers} / ${activeCustomers.length}`} />
      </div>

      <div className="grid gap-4 xl:grid-cols-[2fr_1fr]">
        <Panel title="Dernières commandes">
          {recent.length === 0 ? (
            <p className="text-sm text-muted">Aucune commande pour le moment.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead><tr className="text-left text-muted"><th className="py-2 pr-3">N°</th><th className="py-2 pr-3">Client</th><th className="py-2 pr-3">Reçue</th><th className="py-2 pr-3 text-right">Total</th><th className="py-2">Statut</th></tr></thead>
                <tbody>
                  {recent.map((o) => (
                    <tr key={o.id} className="border-t border-mint-50">
                      <td className="py-2.5 pr-3 font-bold"><Link href={`/admin/commandes/${o.id}`} className="hover:underline">{o.code}</Link></td>
                      <td className="py-2.5 pr-3">{o.customerName}</td>
                      <td className="py-2.5 pr-3 text-muted">{formatDateTime(o.createdAt)}</td>
                      <td className="py-2.5 pr-3 text-right font-semibold">{fcfa(o.total)}</td>
                      <td className="py-2.5"><span className={`rounded-full px-2.5 py-1 text-xs font-bold ${STATUS_TONE[o.status]}`}>{STATUS_LABELS[o.status]}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Panel>
        <div className="flex flex-col gap-4">
          <Panel title="Produits les plus vendus">
            {top.length === 0 ? <p className="text-sm text-muted">Pas encore de ventes sur la période.</p> : (
              <ol className="flex flex-col gap-2 text-sm">
                {top.map((t, i) => (
                  <li key={t.productName} className="flex justify-between gap-2"><span>{i + 1}. {t.productName}</span><span className="font-semibold">{t._sum.quantity} · {fcfa(t._sum.lineTotal ?? 0)}</span></li>
                ))}
              </ol>
            )}
          </Panel>
          <Panel title="Produits indisponibles">
            {unavailable.length === 0 ? <p className="text-sm text-muted">Tout est disponible.</p> : (
              <ul className="flex flex-col gap-1.5 text-sm">{unavailable.map((p) => <li key={p.id}><Link href={`/admin/produits/${p.id}`} className="hover:underline">{p.name}</Link></li>)}</ul>
            )}
          </Panel>
          <Panel title="Abonnements">
            <p className="text-sm"><strong>{activeSubs}</strong> actif(s) · <strong>{pendingSubs}</strong> en attente de paiement</p>
            <Link href="/admin/abonnements" className="mt-2 inline-block text-sm font-semibold text-mint-700 underline">Gérer les abonnements</Link>
          </Panel>
          <Panel title="Stock bas">
            {lowStock.length === 0 ? <p className="text-sm text-muted">{ingredients.length === 0 ? "Aucun ingrédient suivi pour l'instant." : "Rien sous le seuil d'alerte."}</p> : (
              <ul className="flex flex-col gap-1.5 text-sm">{lowStock.map((i) => <li key={i.id}><Link href="/admin/stocks" className="hover:underline">{i.name}</Link> — <span className="font-bold text-red-700">{i.stock} {i.unit}</span></li>)}</ul>
            )}
          </Panel>
        </div>
      </div>
    </div>
  );
}

function Kpi({ label, value, tone = "bg-white", href }: { label: string; value: string; tone?: string; href?: string }) {
  const inner = (
    <>
      <p className="text-xs font-semibold text-muted">{label}</p>
      <p className="mt-1 font-display text-3xl font-extrabold">{value}</p>
    </>
  );
  return href ? <Link href={href} className={`rounded-2xl p-4 hover:ring-2 hover:ring-mint-300 ${tone}`}>{inner}</Link> : <div className={`rounded-2xl p-4 ${tone}`}>{inner}</div>;
}

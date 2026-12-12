import Link from "next/link";
import { assignCourierAction, courierUpdateAction } from "@/actions/delivery";
import { AutoRefresh } from "@/components/AutoRefresh";
import { ErrorBanner, PageHeader, Panel } from "@/components/admin/ui";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { fcfa, formatDateTime } from "@/lib/format";
import { STATUS_LABELS, STATUS_TONE } from "@/lib/order-status";
import { can } from "@/lib/permissions";
import { beninDay } from "@/lib/subscriptions";
import { redirect } from "next/navigation";

export const metadata = { title: "Livraisons" };

const ACTIVE = ["CONFIRMED", "PREPARING", "READY", "OUT_FOR_DELIVERY"] as const;

function mapsUrl(o: { addressText: string | null; landmark: string | null; zoneName: string | null }) {
  const q = [o.addressText, o.landmark, o.zoneName, "Bénin"].filter(Boolean).join(", ");
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`;
}

export default async function Deliveries({ searchParams }: { searchParams: Promise<{ erreur?: string }> }) {
  const user = await getCurrentUser();
  if (!user) redirect("/connexion?suite=/admin/livraisons");
  const isCourier = can(user.role, "deliveries.own") && !can(user.role, "deliveries.assign");
  if (!isCourier && !can(user.role, "deliveries.assign")) redirect("/admin/refuse");
  const sp = await searchParams;
  const today = beninDay(new Date());

  if (isCourier) {
    const [mine, done] = await Promise.all([
      db.order.findMany({
        where: { courierId: user.id, status: { in: [...ACTIVE] } },
        orderBy: [{ status: "desc" }, { createdAt: "asc" }],
        include: { items: { select: { quantity: true, productName: true } } },
      }),
      db.order.findMany({ where: { courierId: user.id, status: "DELIVERED", deliveredAt: { gte: today } }, select: { id: true, code: true, total: true, paymentMethod: true } }),
    ]);
    const cash = done.filter((o) => o.paymentMethod === "CASH_ON_DELIVERY").reduce((s, o) => s + o.total, 0);
    return (
      <div className="mx-auto flex max-w-xl flex-col gap-4">
        <AutoRefresh seconds={30} />
        <PageHeader title="Mes livraisons" sub={`${mine.length} en cours · ${done.length} livrée(s) aujourd'hui · ${fcfa(cash)} encaissés à la livraison`} />
        <ErrorBanner message={sp.erreur} />
        {mine.length === 0 && <Panel><p className="text-center text-muted">Aucune livraison pour toi pour le moment. La page se met à jour toute seule.</p></Panel>}
        {mine.map((o) => (
          <section key={o.id} className="flex flex-col gap-3 rounded-3xl border border-mint-100 bg-white p-5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xl font-extrabold">{o.code}</p>
              <span className={`rounded-full px-3 py-1 text-sm font-bold ${STATUS_TONE[o.status]}`}>{STATUS_LABELS[o.status]}</span>
            </div>
            <div>
              <p className="font-bold">{o.customerName}</p>
              <p>{o.addressText}</p>
              {o.landmark && <p className="text-muted">Repère : {o.landmark}</p>}
              <p className="text-sm text-muted">{o.zoneName}</p>
            </div>
            <p className="text-sm">{o.items.map((i) => `${i.quantity}× ${i.productName}`).join(", ")}</p>
            {o.note && <p className="rounded-xl bg-sun-100 p-2 text-sm">Note : {o.note}</p>}
            <p className="font-bold">{o.paymentMethod === "CASH_ON_DELIVERY" ? `À encaisser : ${fcfa(o.total)}` : "Déjà payé en ligne"}</p>
            <div className="grid grid-cols-2 gap-2">
              <a href={`tel:${o.customerPhone}`} className="flex h-12 items-center justify-center rounded-xl border border-mint-200 font-bold">📞 Appeler</a>
              <a href={mapsUrl(o)} target="_blank" rel="noopener noreferrer" className="flex h-12 items-center justify-center rounded-xl border border-mint-200 font-bold">🗺️ Itinéraire</a>
            </div>
            {o.status === "READY" && (
              <form action={courierUpdateAction}>
                <input type="hidden" name="orderId" value={o.id} /><input type="hidden" name="to" value="OUT_FOR_DELIVERY" />
                <button className="h-14 w-full rounded-2xl bg-mint-700 text-lg font-bold text-white">Je pars livrer</button>
              </form>
            )}
            {o.status === "OUT_FOR_DELIVERY" && (
              <form action={courierUpdateAction}>
                <input type="hidden" name="orderId" value={o.id} /><input type="hidden" name="to" value="DELIVERED" />
                <button className="h-14 w-full rounded-2xl bg-ink text-lg font-bold text-white">Livrée{o.paymentMethod === "CASH_ON_DELIVERY" ? " et encaissée" : ""} ✓</button>
              </form>
            )}
            {(o.status === "CONFIRMED" || o.status === "PREPARING") && <p className="text-center text-sm text-muted">En cuisine — attends qu&apos;elle soit prête.</p>}
          </section>
        ))}
      </div>
    );
  }

  // Vue responsable : affectation des livreurs
  const [orders, couriers] = await Promise.all([
    db.order.findMany({
      where: { fulfillment: "DELIVERY", status: { in: [...ACTIVE] } },
      orderBy: { createdAt: "asc" },
      include: { courier: { select: { id: true, name: true } } },
    }),
    db.user.findMany({ where: { role: "COURIER", isActive: true }, orderBy: { name: "asc" }, select: { id: true, name: true } }),
  ]);
  return (
    <div className="flex flex-col gap-4">
      <AutoRefresh seconds={30} />
      <PageHeader title="Livraisons" sub={`${orders.length} livraison(s) en cours · ${couriers.length} livreur(s) actif(s)`} />
      <ErrorBanner message={sp.erreur} />
      {couriers.length === 0 && (
        <p className="rounded-2xl bg-sun-100 p-4 text-sm">Aucun livreur. Crée un compte avec le rôle <strong>Livreur</strong> dans <Link href="/admin/utilisateurs" className="underline">Utilisateurs</Link>, puis donne-lui le lien d&apos;accès secret : il verra seulement ses livraisons.</p>
      )}
      <Panel>
        {orders.length === 0 ? <p className="text-sm text-muted">Aucune livraison en cours.</p> : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-sm">
              <thead><tr className="text-left text-muted"><th className="py-2 pr-3">Commande</th><th className="pr-3">Adresse</th><th className="pr-3">Statut</th><th>Livreur</th></tr></thead>
              <tbody>
                {orders.map((o) => (
                  <tr key={o.id} className="border-t border-mint-50 align-top">
                    <td className="py-2.5 pr-3"><Link href={`/admin/commandes/${o.id}`} className="font-bold hover:underline">{o.code}</Link><span className="block text-xs text-muted">{formatDateTime(o.createdAt)} · {fcfa(o.total)}</span></td>
                    <td className="pr-3">{o.zoneName} · {o.addressText}{o.landmark && <span className="block text-xs text-muted">{o.landmark}</span>}</td>
                    <td className="pr-3"><span className={`rounded-full px-2.5 py-1 text-xs font-bold ${STATUS_TONE[o.status]}`}>{STATUS_LABELS[o.status]}</span></td>
                    <td>
                      <form action={assignCourierAction} className="flex gap-2">
                        <input type="hidden" name="orderId" value={o.id} /><input type="hidden" name="back" value="/admin/livraisons" />
                        <label className="sr-only" htmlFor={`c-${o.id}`}>Livreur pour {o.code}</label>
                        <select id={`c-${o.id}`} name="courierId" defaultValue={o.courierId ?? ""} className="h-9 rounded-lg border border-mint-200 bg-white px-2">
                          <option value="">— Aucun —</option>
                          {couriers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                        </select>
                        <button className="h-9 rounded-lg bg-mint-700 px-3 font-bold text-white">OK</button>
                      </form>
                    </td>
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

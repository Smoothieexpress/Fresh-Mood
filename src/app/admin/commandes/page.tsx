import Link from "next/link";
import { AutoRefresh } from "@/components/AutoRefresh";
import { PageHeader, Panel } from "@/components/admin/ui";
import { requirePermission } from "@/lib/auth";
import { db } from "@/lib/db";
import { fcfa, formatDateTime } from "@/lib/format";
import { PAYMENT_LABELS, STATUS_LABELS, STATUS_TONE } from "@/lib/order-status";
import type { Prisma } from "@/generated/prisma/client";
import type { OrderStatus } from "@/generated/prisma/enums";

export const metadata = { title: "Commandes" };

const FILTERS: Record<string, { label: string; statuses?: OrderStatus[] }> = {
  "a-traiter": { label: "À traiter", statuses: ["PENDING_CONFIRMATION", "PAYMENT_PENDING"] },
  "en-cours": { label: "En cours", statuses: ["CONFIRMED", "PREPARING", "READY", "OUT_FOR_DELIVERY"] },
  livrees: { label: "Livrées", statuses: ["DELIVERED"] },
  annulees: { label: "Annulées", statuses: ["CANCELLED", "REFUNDED"] },
  toutes: { label: "Toutes" },
};

export default async function OrdersPage({ searchParams }: PageProps<"/admin/commandes">) {
  await requirePermission("orders.view");
  const sp = await searchParams;
  const key = typeof sp.statut === "string" && sp.statut in FILTERS ? sp.statut : "a-traiter";
  const q = typeof sp.q === "string" ? sp.q.trim().slice(0, 40) : "";
  const where: Prisma.OrderWhereInput = {};
  if (FILTERS[key].statuses) where.status = { in: FILTERS[key].statuses };
  if (q) where.OR = [{ code: { contains: q.toUpperCase() } }, { customerPhone: { contains: q.replace(/\s/g, "") } }, { customerName: { contains: q, mode: "insensitive" } }];
  const orders = await db.order.findMany({ where, orderBy: { createdAt: "desc" }, take: 100, include: { payments: { select: { status: true } }, _count: { select: { items: true } } } });

  return (
    <div>
      <AutoRefresh seconds={20} />
      <PageHeader title="Commandes" sub="Mise à jour automatique toutes les 20 secondes." />
      <div className="mb-4 flex flex-wrap items-center gap-2">
        {Object.entries(FILTERS).map(([k, f]) => (
          <Link key={k} href={`/admin/commandes?statut=${k}`} className={`rounded-full px-4 py-2 text-sm font-bold ${k === key ? "bg-ink text-white" : "bg-white hover:bg-mint-50"}`}>{f.label}</Link>
        ))}
        <form className="ml-auto flex gap-2">
          <input type="hidden" name="statut" value="toutes" />
          <label htmlFor="q" className="sr-only">Rechercher</label>
          <input id="q" name="q" defaultValue={q} placeholder="N°, nom ou téléphone" className="h-10 rounded-xl border border-mint-200 bg-white px-3 text-sm" />
          <button className="h-10 rounded-xl bg-mint-700 px-4 text-sm font-bold text-white">Chercher</button>
        </form>
      </div>
      <Panel>
        {orders.length === 0 ? <p className="text-sm text-muted">Aucune commande.</p> : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-sm">
              <thead><tr className="text-left text-muted"><th className="py-2 pr-3">N°</th><th className="pr-3">Reçue</th><th className="pr-3">Client</th><th className="pr-3">Réception</th><th className="pr-3">Paiement</th><th className="pr-3 text-right">Total</th><th>Statut</th></tr></thead>
              <tbody>
                {orders.map((o) => (
                  <tr key={o.id} className="border-t border-mint-50">
                    <td className="py-3 pr-3 font-bold"><Link href={`/admin/commandes/${o.id}`} className="text-mint-800 hover:underline">{o.code}</Link></td>
                    <td className="pr-3 text-muted">{formatDateTime(o.createdAt)}</td>
                    <td className="pr-3">{o.customerName}<span className="block text-xs text-muted">{o.customerPhone}</span></td>
                    <td className="pr-3">{o.fulfillment === "DELIVERY" ? o.zoneName ?? "Livraison" : "Retrait"}</td>
                    <td className="pr-3">{PAYMENT_LABELS[o.paymentMethod].split(" /")[0]}{o.payments.some((p) => p.status === "SUCCEEDED") && <span className="ml-1 font-bold text-mint-800">✓ payé</span>}</td>
                    <td className="pr-3 text-right font-semibold">{fcfa(o.total)}</td>
                    <td><span className={`whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-bold ${STATUS_TONE[o.status]}`}>{STATUS_LABELS[o.status]}</span></td>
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

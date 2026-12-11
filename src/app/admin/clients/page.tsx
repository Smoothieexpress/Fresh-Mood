import { PageHeader, Panel } from "@/components/admin/ui";
import { requirePermission } from "@/lib/auth";
import { db } from "@/lib/db";
import { fcfa, formatDateTime } from "@/lib/format";

export const metadata = { title: "Clients" };

/** Clients regroupés par numéro de téléphone (avec ou sans compte). */
export default async function CustomersAdmin({ searchParams }: PageProps<"/admin/clients">) {
  await requirePermission("customers.view");
  const q = (await searchParams).q;
  const search = typeof q === "string" ? q.trim().slice(0, 40) : "";
  const rows = await db.order.groupBy({
    by: ["customerPhone"],
    where: { status: { notIn: ["CANCELLED"] }, ...(search ? { OR: [{ customerPhone: { contains: search.replace(/\s/g, "") } }, { customerName: { contains: search, mode: "insensitive" } }] } : {}) },
    _count: true,
    _sum: { total: true },
    _max: { createdAt: true, customerName: true },
    orderBy: { _max: { createdAt: "desc" } },
    take: 200,
  });
  const accounts = await db.user.findMany({ where: { phone: { in: rows.map((r) => r.customerPhone) } }, select: { phone: true, marketingConsent: true } });
  const acc = new Map(accounts.map((a) => [a.phone, a]));
  return (
    <div>
      <PageHeader title="Clients" sub={`${rows.length} client(s) ayant commandé`} />
      <form className="mb-4 flex gap-2">
        <label htmlFor="q" className="sr-only">Rechercher</label>
        <input id="q" name="q" defaultValue={search} placeholder="Nom ou téléphone" className="h-10 rounded-xl border border-mint-200 bg-white px-3 text-sm" />
        <button className="h-10 rounded-xl bg-mint-700 px-4 text-sm font-bold text-white">Chercher</button>
      </form>
      <Panel>
        {rows.length === 0 ? <p className="text-sm text-muted">Aucun client pour le moment.</p> : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-sm">
              <thead><tr className="text-left text-muted"><th className="py-2 pr-3">Client</th><th className="pr-3">Commandes</th><th className="pr-3 text-right">Total dépensé</th><th className="pr-3">Dernière commande</th><th>Compte</th></tr></thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.customerPhone} className="border-t border-mint-50">
                    <td className="py-2.5 pr-3"><a href={`/admin/commandes?statut=toutes&q=${encodeURIComponent(r.customerPhone)}`} className="font-bold hover:underline">{r._max.customerName}</a><span className="block text-xs text-muted">{r.customerPhone}</span></td>
                    <td className="pr-3">{r._count}</td>
                    <td className="pr-3 text-right font-semibold">{fcfa(r._sum.total ?? 0)}</td>
                    <td className="pr-3 text-muted">{r._max.createdAt ? formatDateTime(r._max.createdAt) : "—"}</td>
                    <td>{acc.has(r.customerPhone) ? `Oui${acc.get(r.customerPhone)!.marketingConsent ? " · offres acceptées" : ""}` : "Non"}</td>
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

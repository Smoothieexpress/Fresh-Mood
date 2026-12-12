import Link from "next/link";
import { PageHeader, Panel } from "@/components/admin/ui";
import { requirePermission } from "@/lib/auth";
import { db } from "@/lib/db";
import { fcfa } from "@/lib/format";
import { recipeCost } from "@/lib/stock";

export const metadata = { title: "Recettes et marges" };

export default async function Recipes() {
  await requirePermission("stock.manage");
  const products = await db.product.findMany({
    where: { isArchived: false },
    orderBy: [{ category: { position: "asc" } }, { name: "asc" }],
    select: { id: true, name: true, price: true, category: { select: { name: true } }, recipe: { select: { quantity: true, ingredient: { select: { costPerUnit: true } } } } },
  });
  return (
    <div className="flex flex-col gap-5">
      <Link href="/admin/stocks" className="text-sm font-semibold text-mint-800 hover:underline">← Stocks</Link>
      <PageHeader title="Recettes et marges" sub="Coût matière calculé à partir des recettes et du coût réel des ingrédients que tu saisis." />
      <Panel>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-sm">
            <thead><tr className="text-left text-muted"><th className="py-2 pr-3">Produit</th><th className="pr-3">Prix</th><th className="pr-3">Coût matière</th><th className="pr-3">Marge brute</th><th /></tr></thead>
            <tbody>
              {products.map((p) => {
                const cost = recipeCost(p.recipe);
                const margin = p.price - cost;
                return (
                  <tr key={p.id} className="border-t border-mint-50">
                    <td className="py-2.5 pr-3"><span className="font-bold">{p.name}</span><span className="block text-xs text-muted">{p.category.name}</span></td>
                    <td className="pr-3">{fcfa(p.price)}</td>
                    <td className="pr-3">{p.recipe.length ? fcfa(cost) : <span className="text-muted">pas de recette</span>}</td>
                    <td className="pr-3">{p.recipe.length ? <span className={margin < p.price * 0.5 ? "font-bold text-red-700" : "font-bold text-mint-800"}>{fcfa(margin)} ({Math.round((margin / p.price) * 100)} %)</span> : "—"}</td>
                    <td><Link href={`/admin/stocks/recettes/${p.id}`} className="font-semibold text-mint-700 underline">{p.recipe.length ? "Modifier" : "Créer"}</Link></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Panel>
    </div>
  );
}

import Link from "next/link";
import { IngredientForm, MovementForm } from "@/components/admin/StockForms";
import { ErrorBanner, PageHeader, Panel } from "@/components/admin/ui";
import { requirePermission } from "@/lib/auth";
import { db } from "@/lib/db";
import { fcfa } from "@/lib/format";

export const metadata = { title: "Stocks" };

const fmt = (n: number) => n.toLocaleString("fr-FR", { maximumFractionDigits: 2 });

export default async function Stocks({ searchParams }: { searchParams: Promise<{ erreur?: string }> }) {
  await requirePermission("stock.manage");
  const sp = await searchParams;
  const ingredients = await db.ingredient.findMany({ orderBy: [{ isActive: "desc" }, { name: "asc" }], include: { _count: { select: { recipeLines: true } } } });
  const low = ingredients.filter((i) => i.isActive && i.stock <= i.alertThreshold);
  const value = ingredients.reduce((s, i) => s + Math.max(0, i.stock) * i.costPerUnit, 0);
  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Stocks"
        sub={`${ingredients.length} ingrédient(s) · ${low.length} sous le seuil · valeur estimée ${fcfa(Math.round(value))}`}
        action={<Link href="/admin/stocks/recettes" className="rounded-xl bg-ink px-4 py-2.5 font-bold text-white">Recettes & marges →</Link>}
      />
      <ErrorBanner message={sp.erreur} />
      <p className="rounded-2xl bg-white p-4 text-sm text-muted">
        Le stock baisse automatiquement quand une commande passe en <strong>préparation</strong>, selon la recette de chaque produit.
        Les options (suppléments) ne sont pas déduites. Fais un inventaire régulier pour corriger les écarts.
      </p>
      <Panel title="Nouvel ingrédient"><IngredientForm /></Panel>
      <Panel title="Ingrédients">
        {ingredients.length === 0 ? <p className="text-sm text-muted">Aucun ingrédient. Ajoute-les ci-dessus avec leur coût réel d&apos;achat.</p> : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] text-sm">
              <thead><tr className="text-left text-muted"><th className="py-2 pr-3">Ingrédient</th><th className="pr-3">Stock</th><th className="pr-3">Seuil</th><th className="pr-3">Coût / unité</th><th className="pr-3">Recettes</th><th>Mouvement rapide</th></tr></thead>
              <tbody>
                {ingredients.map((i) => {
                  const isLow = i.isActive && i.stock <= i.alertThreshold;
                  return (
                    <tr key={i.id} className={`border-t border-mint-50 ${i.isActive ? "" : "opacity-50"}`}>
                      <td className="py-2.5 pr-3"><Link href={`/admin/stocks/${i.id}`} className="font-bold hover:underline">{i.name}</Link>{!i.isActive && <span className="ml-1 text-xs">(inactif)</span>}</td>
                      <td className={`pr-3 font-bold ${isLow ? "text-red-700" : ""}`}>{fmt(i.stock)} {i.unit}{isLow && " ⚠"}</td>
                      <td className="pr-3">{fmt(i.alertThreshold)} {i.unit}</td>
                      <td className="pr-3">{fmt(i.costPerUnit)} F</td>
                      <td className="pr-3">{i._count.recipeLines}</td>
                      <td><MovementForm ingredientId={i.id} unit={i.unit} back="/admin/stocks" compact /></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
    </div>
  );
}

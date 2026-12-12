import Link from "next/link";
import { notFound } from "next/navigation";
import { deleteRecipeLineAction, saveRecipeLineAction } from "@/actions/stock";
import { ErrorBanner, PageHeader, Panel } from "@/components/admin/ui";
import { requirePermission } from "@/lib/auth";
import { db } from "@/lib/db";
import { fcfa } from "@/lib/format";
import { recipeCost } from "@/lib/stock";

export default async function RecipeEditor({ params, searchParams }: { params: Promise<{ productId: string }>; searchParams: Promise<{ erreur?: string }> }) {
  await requirePermission("stock.manage");
  const { productId } = await params;
  const sp = await searchParams;
  const [product, ingredients] = await Promise.all([
    db.product.findUnique({ where: { id: productId }, include: { recipe: { include: { ingredient: true }, orderBy: { ingredient: { name: "asc" } } } } }),
    db.ingredient.findMany({ where: { isActive: true }, orderBy: { name: "asc" } }),
  ]);
  if (!product) notFound();
  const cost = recipeCost(product.recipe);
  return (
    <div className="flex flex-col gap-5">
      <Link href="/admin/stocks/recettes" className="text-sm font-semibold text-mint-800 hover:underline">← Recettes</Link>
      <PageHeader title={`Recette : ${product.name}`} sub={`Pour 1 portion${product.portion ? ` (${product.portion})` : ""} · prix ${fcfa(product.price)} · coût matière ${fcfa(cost)}`} />
      <ErrorBanner message={sp.erreur} />
      <Panel title="Ingrédients de la recette">
        {product.recipe.length === 0 ? <p className="text-sm text-muted">Aucun ingrédient pour l&apos;instant.</p> : (
          <ul className="flex flex-col divide-y divide-mint-50">
            {product.recipe.map((l) => (
              <li key={l.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm">
                <span><strong>{l.ingredient.name}</strong> · {l.quantity} {l.ingredient.unit} · {fcfa(Math.round(l.quantity * l.ingredient.costPerUnit))}</span>
                <form action={deleteRecipeLineAction}>
                  <input type="hidden" name="productId" value={product.id} /><input type="hidden" name="lineId" value={l.id} />
                  <button className="rounded-lg border border-red-200 px-3 py-1 text-red-800 hover:bg-red-50">Retirer</button>
                </form>
              </li>
            ))}
          </ul>
        )}
      </Panel>
      <Panel title="Ajouter ou modifier une quantité">
        {ingredients.length === 0 ? <p className="text-sm text-muted">Crée d&apos;abord des ingrédients dans <Link href="/admin/stocks" className="underline">Stocks</Link>.</p> : (
          <form action={saveRecipeLineAction} className="flex flex-wrap items-end gap-2">
            <input type="hidden" name="productId" value={product.id} />
            <label className="flex flex-col gap-1 text-sm font-semibold">Ingrédient
              <select name="ingredientId" required className="h-11 rounded-xl border border-mint-200 bg-white px-3">
                {ingredients.map((i) => <option key={i.id} value={i.id}>{i.name} ({i.unit})</option>)}
              </select>
            </label>
            <label className="flex flex-col gap-1 text-sm font-semibold">Quantité par portion
              <input name="quantity" type="number" min={0} step="any" required className="h-11 w-32 rounded-xl border border-mint-200 px-3" />
            </label>
            <button className="h-11 rounded-xl bg-mint-700 px-4 font-bold text-white">Enregistrer</button>
          </form>
        )}
      </Panel>
    </div>
  );
}

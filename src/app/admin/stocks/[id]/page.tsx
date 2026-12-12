import Link from "next/link";
import { notFound } from "next/navigation";
import { IngredientForm, MovementForm } from "@/components/admin/StockForms";
import { ErrorBanner, PageHeader, Panel } from "@/components/admin/ui";
import { requirePermission } from "@/lib/auth";
import { db } from "@/lib/db";
import { formatDateTime } from "@/lib/format";

const REASONS: Record<string, string> = { purchase: "Achat", waste: "Perte", adjust: "Inventaire", order: "Commande" };

export default async function IngredientPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ erreur?: string }> }) {
  await requirePermission("stock.manage");
  const { id } = await params;
  const sp = await searchParams;
  const ing = await db.ingredient.findUnique({
    where: { id },
    include: {
      movements: { orderBy: { createdAt: "desc" }, take: 50, include: { order: { select: { id: true, code: true } }, user: { select: { name: true } } } },
      recipeLines: { include: { product: { select: { id: true, name: true } } } },
    },
  });
  if (!ing) notFound();
  return (
    <div className="flex flex-col gap-5">
      <Link href="/admin/stocks" className="text-sm font-semibold text-mint-800 hover:underline">← Tous les ingrédients</Link>
      <PageHeader title={ing.name} sub={`Stock actuel : ${ing.stock.toLocaleString("fr-FR", { maximumFractionDigits: 2 })} ${ing.unit}`} />
      <ErrorBanner message={sp.erreur} />
      <Panel title="Mouvement de stock"><MovementForm ingredientId={ing.id} unit={ing.unit} back={`/admin/stocks/${ing.id}`} /></Panel>
      <Panel title="Fiche"><IngredientForm ing={ing} /></Panel>
      <Panel title="Utilisé dans">
        {ing.recipeLines.length === 0 ? <p className="text-sm text-muted">Aucune recette.</p> : (
          <ul className="flex flex-wrap gap-2 text-sm">{ing.recipeLines.map((l) => <li key={l.id}><Link href={`/admin/stocks/recettes/${l.product.id}`} className="rounded-full bg-mint-50 px-3 py-1 hover:underline">{l.product.name} · {l.quantity} {ing.unit}</Link></li>)}</ul>
        )}
      </Panel>
      <Panel title="Historique (50 derniers)">
        {ing.movements.length === 0 ? <p className="text-sm text-muted">Aucun mouvement.</p> : (
          <ul className="flex flex-col divide-y divide-mint-50 text-sm">
            {ing.movements.map((m) => (
              <li key={m.id} className="flex flex-wrap justify-between gap-2 py-2">
                <span>{formatDateTime(m.createdAt)} · {REASONS[m.reason] ?? m.reason}{m.order && <> · <Link href={`/admin/commandes/${m.order.id}`} className="underline">{m.order.code}</Link></>}{m.user && ` · ${m.user.name}`}{m.note && ` · ${m.note}`}</span>
                <span className={`font-bold ${m.delta < 0 ? "text-red-700" : "text-mint-800"}`}>{m.delta > 0 ? "+" : ""}{m.delta.toLocaleString("fr-FR", { maximumFractionDigits: 2 })} {ing.unit}</span>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
}

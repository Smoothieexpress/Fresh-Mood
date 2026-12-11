import Link from "next/link";
import { toggleProductAction } from "@/actions/admin";
import { ButtonLink, PageHeader, Panel } from "@/components/admin/ui";
import { ProductVisual } from "@/components/ProductVisual";
import { requirePermission } from "@/lib/auth";
import { db } from "@/lib/db";
import { fcfa } from "@/lib/format";

export const metadata = { title: "Catalogue" };

export default async function ProductsAdmin({ searchParams }: PageProps<"/admin/produits">) {
  await requirePermission("catalog.manage");
  const sp = await searchParams;
  const archived = sp.archives === "1";
  const products = await db.product.findMany({
    where: { isArchived: archived },
    include: { category: true, _count: { select: { optionGroups: true } } },
    orderBy: [{ category: { position: "asc" } }, { position: "asc" }, { name: "asc" }],
  });
  return (
    <div>
      <PageHeader title="Catalogue" sub={`${products.length} produit(s) ${archived ? "archivé(s)" : "actif(s)"}`} action={<ButtonLink href="/admin/produits/nouveau">+ Nouveau produit</ButtonLink>} />
      <div className="mb-4 flex gap-2 text-sm font-bold">
        <Link href="/admin/produits" className={`rounded-full px-4 py-2 ${!archived ? "bg-ink text-white" : "bg-white"}`}>Actifs</Link>
        <Link href="/admin/produits?archives=1" className={`rounded-full px-4 py-2 ${archived ? "bg-ink text-white" : "bg-white"}`}>Archivés</Link>
      </div>
      <Panel>
        {products.length === 0 ? <p className="text-sm text-muted">Aucun produit. Commence par en créer un.</p> : (
          <ul className="flex flex-col divide-y divide-mint-50">
            {products.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center gap-4 py-3">
                <ProductVisual imageUrl={p.imageUrl} name={p.name} categoryTheme={p.category.theme} ingredients={p.ingredients} className="h-14 w-14 rounded-xl" sizes="56px" />
                <div className="min-w-0 flex-1">
                  <Link href={`/admin/produits/${p.id}`} className="font-bold hover:underline">{p.name}</Link>
                  <p className="text-sm text-muted">{p.category.name} · {fcfa(p.price)}{p._count.optionGroups ? ` · ${p._count.optionGroups} étape(s) de personnalisation` : ""}{p.nutritionValidated ? " · nutrition validée" : ""}</p>
                </div>
                <form action={toggleProductAction}>
                  <input type="hidden" name="id" value={p.id} /><input type="hidden" name="field" value="isAvailable" />
                  <button className={`rounded-full px-3 py-1.5 text-sm font-bold ${p.isAvailable ? "bg-mint-100 text-mint-900" : "bg-red-100 text-red-900"}`}>{p.isAvailable ? "Disponible" : "Indisponible"}</button>
                </form>
                <form action={toggleProductAction}>
                  <input type="hidden" name="id" value={p.id} /><input type="hidden" name="field" value="isArchived" />
                  <button className="rounded-full border border-mint-200 px-3 py-1.5 text-sm font-semibold">{p.isArchived ? "Restaurer" : "Archiver"}</button>
                </form>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
}

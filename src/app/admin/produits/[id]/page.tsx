import Link from "next/link";
import { notFound } from "next/navigation";
import { ProductForm } from "@/components/admin/ProductForm";
import { PageHeader } from "@/components/admin/ui";
import { requirePermission } from "@/lib/auth";
import { GOALS } from "@/lib/catalog";
import { db } from "@/lib/db";

export const metadata = { title: "Modifier un produit" };

export default async function EditProduct({ params, searchParams }: PageProps<"/admin/produits/[id]">) {
  await requirePermission("catalog.manage");
  const { id } = await params;
  const saved = (await searchParams).enregistre === "1";
  const [p, categories] = await Promise.all([
    db.product.findUnique({ where: { id }, include: { optionGroups: { orderBy: { position: "asc" }, include: { options: { orderBy: { position: "asc" } } } } } }),
    db.category.findMany({ orderBy: { position: "asc" }, select: { id: true, name: true } }),
  ]);
  if (!p) notFound();
  const n = (v: number | null) => (v === null ? "" : v);
  return (
    <div>
      <Link href="/admin/produits" className="text-sm font-semibold text-mint-800 hover:underline">← Catalogue</Link>
      <PageHeader title={p.name} action={<Link href={`/produit/${p.slug}`} target="_blank" className="font-semibold text-mint-800 underline">Voir sur le site</Link>} />
      {saved && <p className="mb-4 rounded-xl bg-mint-100 p-3 font-semibold text-mint-900">Produit enregistré.</p>}
      <ProductForm
        key={p.updatedAt.toISOString()}
        categories={categories}
        goals={GOALS}
        values={{
          id: p.id, name: p.name, slug: p.slug, categoryId: p.categoryId, price: p.price, description: p.description ?? "", portion: p.portion ?? "",
          prepMinutes: n(p.prepMinutes), ingredients: p.ingredients ?? "", allergens: p.allergens.join(", "), goals: p.goals.join(", "), imageUrl: p.imageUrl ?? "",
          isAvailable: p.isAvailable, isFeatured: p.isFeatured, isNew: p.isNew, position: p.position,
          calories: n(p.calories), proteinG: n(p.proteinG), carbsG: n(p.carbsG), fatG: n(p.fatG), fiberG: n(p.fiberG), nutritionValidated: p.nutritionValidated,
          groups: p.optionGroups.map((g) => ({ name: g.name, minSelect: g.minSelect, maxSelect: g.maxSelect, options: g.options.map((o) => ({ name: o.name, priceDelta: o.priceDelta, isAvailable: o.isAvailable })) })),
        }}
      />
    </div>
  );
}

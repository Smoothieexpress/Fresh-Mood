import { ProductForm } from "@/components/admin/ProductForm";
import { PageHeader } from "@/components/admin/ui";
import { requirePermission } from "@/lib/auth";
import { GOALS } from "@/lib/catalog";
import { db } from "@/lib/db";

export const metadata = { title: "Nouveau produit" };

export default async function NewProduct() {
  await requirePermission("catalog.manage");
  const categories = await db.category.findMany({ orderBy: { position: "asc" }, select: { id: true, name: true } });
  return (
    <div>
      <PageHeader title="Nouveau produit" />
      <ProductForm
        categories={categories}
        goals={GOALS}
        values={{ name: "", slug: "", categoryId: "", price: "", description: "", portion: "", prepMinutes: "", ingredients: "", allergens: "", goals: "", imageUrl: "", isAvailable: true, isFeatured: false, isNew: true, position: 0, calories: "", proteinG: "", carbsG: "", fatG: "", fiberG: "", nutritionValidated: false, groups: [] }}
      />
    </div>
  );
}

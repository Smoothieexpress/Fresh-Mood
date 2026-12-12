"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { audit, requirePermission } from "@/lib/auth";
import { db } from "@/lib/db";

const num = (max: number) => z.coerce.number().finite().min(0).max(max);
const fail = (back: string, msg: string): never => redirect(`${back}?erreur=${encodeURIComponent(msg)}`);

const ingredientSchema = z.object({
  name: z.string().trim().min(2, "Nom trop court.").max(80),
  unit: z.enum(["g", "ml", "pièce"]),
  alertThreshold: num(1_000_000),
  costPerUnit: num(1_000_000),
});

export async function saveIngredientAction(form: FormData) {
  const user = await requirePermission("stock.manage");
  const id = String(form.get("id") ?? "");
  const back = id ? `/admin/stocks/${id}` : "/admin/stocks";
  const parsed = ingredientSchema.safeParse({
    name: form.get("name"), unit: form.get("unit"),
    alertThreshold: form.get("alertThreshold") || 0, costPerUnit: form.get("costPerUnit") || 0,
  });
  if (!parsed.success) fail(back, parsed.error!.issues[0].message);
  const data = { ...parsed.data!, isActive: id ? form.get("isActive") === "on" : true };
  const dup = await db.ingredient.findFirst({ where: { name: { equals: data.name, mode: "insensitive" }, NOT: id ? { id } : undefined } });
  if (dup) fail(back, "Un ingrédient porte déjà ce nom.");
  const ing = id ? await db.ingredient.update({ where: { id }, data }) : await db.ingredient.create({ data });
  await audit(user.id, id ? "ingredient.update" : "ingredient.create", "ingredient", ing.id, data);
  revalidatePath("/admin/stocks", "layout");
  redirect(id ? back : `/admin/stocks/${ing.id}`);
}

/** Entrée (achat), sortie (perte) ou inventaire (stock compté). */
export async function stockMovementAction(form: FormData) {
  const user = await requirePermission("stock.manage");
  const id = z.string().min(1).max(40).parse(form.get("ingredientId"));
  const back = String(form.get("back") ?? `/admin/stocks/${id}`);
  const kind = z.enum(["purchase", "waste", "count"]).safeParse(form.get("kind"));
  const qty = num(10_000_000).safeParse(form.get("quantity"));
  if (!kind.success || !qty.success) fail(back, "Quantité invalide.");
  const note = String(form.get("note") ?? "").trim().slice(0, 200) || null;
  await db.$transaction(async (tx) => {
    const ing = await tx.ingredient.findUnique({ where: { id } });
    if (!ing) return;
    const delta = kind.data === "purchase" ? qty.data! : kind.data === "waste" ? -qty.data! : qty.data! - ing.stock;
    if (delta === 0) return;
    await tx.ingredient.update({ where: { id }, data: { stock: { increment: delta } } });
    await tx.stockMovement.create({ data: { ingredientId: id, delta, reason: kind.data === "count" ? "adjust" : kind.data!, userId: user.id, note } });
  });
  revalidatePath("/admin/stocks", "layout");
  redirect(back);
}

export async function saveRecipeLineAction(form: FormData) {
  const user = await requirePermission("stock.manage");
  const productId = z.string().min(1).max(40).parse(form.get("productId"));
  const back = `/admin/stocks/recettes/${productId}`;
  const ingredientId = String(form.get("ingredientId") ?? "");
  const qty = z.coerce.number().finite().positive().max(100_000).safeParse(form.get("quantity"));
  if (!ingredientId || !qty.success) fail(back, "Choisis un ingrédient et une quantité positive.");
  await db.recipeLine.upsert({
    where: { productId_ingredientId: { productId, ingredientId } },
    create: { productId, ingredientId, quantity: qty.data! },
    update: { quantity: qty.data! },
  });
  await audit(user.id, "recipe.save", "product", productId, { ingredientId, quantity: qty.data });
  revalidatePath(back);
  redirect(back);
}

export async function deleteRecipeLineAction(form: FormData) {
  await requirePermission("stock.manage");
  const productId = z.string().min(1).max(40).parse(form.get("productId"));
  const lineId = z.string().min(1).max(40).parse(form.get("lineId"));
  await db.recipeLine.deleteMany({ where: { id: lineId, productId } });
  revalidatePath(`/admin/stocks/recettes/${productId}`);
  redirect(`/admin/stocks/recettes/${productId}`);
}

import "server-only";
import type { db } from "./db";

type Tx = Parameters<Parameters<typeof db.$transaction>[0]>[0];

/**
 * Déduit les ingrédients des recettes quand une commande passe « en préparation ».
 * Une seule fois par commande (drapeau stockDeducted). Le stock peut passer sous zéro :
 * c'est le reflet de la réalité (un achat non saisi), signalé en alerte dans l'admin.
 * Les options (suppléments) ne sont pas encore déduites : seule la recette de base compte.
 */
export async function deductStock(tx: Tx, orderId: string, userId: string | null) {
  const claimed = await tx.order.updateMany({ where: { id: orderId, stockDeducted: false }, data: { stockDeducted: true } });
  if (claimed.count === 0) return;
  const items = await tx.orderItem.findMany({
    where: { orderId, productId: { not: null } },
    select: { quantity: true, product: { select: { recipe: { select: { ingredientId: true, quantity: true } } } } },
  });
  const totals = new Map<string, number>();
  for (const it of items) for (const r of it.product?.recipe ?? []) totals.set(r.ingredientId, (totals.get(r.ingredientId) ?? 0) + r.quantity * it.quantity);
  for (const [ingredientId, qty] of totals) {
    if (qty <= 0) continue;
    await tx.ingredient.update({ where: { id: ingredientId }, data: { stock: { decrement: qty } } });
    await tx.stockMovement.create({ data: { ingredientId, delta: -qty, reason: "order", orderId, userId } });
  }
}

/** Coût de revient d'une portion à partir de la recette. */
export function recipeCost(lines: { quantity: number; ingredient: { costPerUnit: number } }[]): number {
  return Math.round(lines.reduce((s, l) => s + l.quantity * l.ingredient.costPerUnit, 0));
}

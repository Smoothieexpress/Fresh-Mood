import "server-only";
import type Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import { db } from "@/lib/db";
import { fcfa, formatDateTime } from "@/lib/format";
import { STATUS_LABELS } from "@/lib/order-status";
import { SUB_STATUS_LABELS, WEEKDAYS, formatDay } from "@/lib/subscriptions";

type Tool = Anthropic.Beta.Messages.BetaTool;

const noInput = { type: "object" as const, properties: {}, additionalProperties: false };

/** Outils publics (tout visiteur). */
const PUBLIC_TOOLS: Tool[] = [
  {
    name: "get_product",
    description: "Détails d'un produit du menu : description, ingrédients, allergènes, options, disponibilité et valeurs nutritionnelles validées. Utilise le slug vu dans le menu (/produit/<slug>).",
    input_schema: { type: "object", properties: { slug: { type: "string", description: "slug du produit" } }, required: ["slug"], additionalProperties: false },
  },
];

/** Outils réservés au client connecté : ils ne lisent QUE ses propres données. */
const USER_TOOLS: Tool[] = [
  { name: "get_my_orders", description: "Les 15 dernières commandes du client connecté (code, date, statut, articles, montant).", input_schema: noInput },
  { name: "get_my_habits", description: "Produits que le client connecté commande le plus et ses favoris, pour personnaliser une recommandation.", input_schema: noInput },
  { name: "get_my_subscriptions", description: "Abonnements du client connecté avec les prochaines livraisons.", input_schema: noInput },
  { name: "get_my_loyalty", description: "Solde de points fidélité du client connecté et derniers mouvements.", input_schema: noInput },
];

export function assistantTools(loggedIn: boolean): Tool[] {
  return loggedIn ? [...PUBLIC_TOOLS, ...USER_TOOLS] : PUBLIC_TOOLS;
}

const slugInput = z.object({ slug: z.string().min(1).max(120) });

export async function runTool(name: string, input: unknown, userId: string | null): Promise<string> {
  if (name === "get_product") {
    const parsed = slugInput.safeParse(input);
    if (!parsed.success) return "Erreur : slug manquant.";
    const slug = parsed.data.slug.replace(/^\/?produit\//, "");
    const p = await db.product.findFirst({
      where: { slug, isArchived: false },
      include: { category: { select: { name: true } }, optionGroups: { include: { options: { where: { isAvailable: true } } } } },
    });
    if (!p) return "Produit introuvable.";
    return JSON.stringify({
      nom: p.name, gamme: p.category.name, prix: fcfa(p.price), portion: p.portion, disponible: p.isAvailable,
      description: p.description, ingredients: p.ingredients, allergenes: p.allergens,
      nutrition: p.nutritionValidated ? { kcal: p.calories, proteines_g: p.proteinG, glucides_g: p.carbsG, lipides_g: p.fatG, fibres_g: p.fiberG } : "non validée — ne donne pas de chiffres",
      options: p.optionGroups.map((g) => ({ groupe: g.name, choix: g.options.map((o) => `${o.name}${o.priceDelta ? ` (+${fcfa(o.priceDelta)})` : ""}`) })),
      lien: `/produit/${p.slug}`,
    });
  }
  if (!userId) return "Le client n'est pas connecté. Invite-le à se connecter sur /connexion.";

  switch (name) {
    case "get_my_orders": {
      const orders = await db.order.findMany({
        where: { userId }, orderBy: { createdAt: "desc" }, take: 15,
        include: { items: { select: { quantity: true, productName: true } } },
      });
      if (!orders.length) return "Aucune commande pour l'instant.";
      return JSON.stringify(orders.map((o) => ({
        code: o.code, date: formatDateTime(o.createdAt), statut: STATUS_LABELS[o.status], total: fcfa(o.total),
        mode: o.fulfillment === "DELIVERY" ? "livraison" : "retrait", articles: o.items.map((i) => `${i.quantity}× ${i.productName}`).join(", "),
        suivi: `/suivi/${o.code}`,
      })));
    }
    case "get_my_habits": {
      const [top, favs] = await Promise.all([
        db.orderItem.groupBy({
          by: ["productName"], where: { order: { userId, status: { notIn: ["CANCELLED", "REFUNDED"] } } },
          _sum: { quantity: true }, orderBy: { _sum: { quantity: "desc" } }, take: 8,
        }),
        db.favorite.findMany({ where: { userId, product: { isArchived: false } }, include: { product: { select: { name: true, slug: true, price: true } } }, take: 20 }),
      ]);
      return JSON.stringify({
        plus_commandes: top.map((t) => ({ produit: t.productName, quantite: t._sum.quantity })),
        favoris: favs.map((f) => ({ produit: f.product.name, prix: fcfa(f.product.price), lien: `/produit/${f.product.slug}` })),
      });
    }
    case "get_my_subscriptions": {
      const subs = await db.subscription.findMany({
        where: { userId }, orderBy: { createdAt: "desc" }, take: 5,
        include: { deliveries: { where: { status: "SCHEDULED" }, orderBy: { date: "asc" }, take: 5 } },
      });
      if (!subs.length) return "Aucun abonnement. Les formules sont sur /programmes.";
      return JSON.stringify(subs.map((s) => ({
        code: s.code, formule: s.planName, statut: SUB_STATUS_LABELS[s.status], prix: fcfa(s.price),
        jours: s.weekdays.map((w) => WEEKDAYS[w - 1]).join(", "), creneau: s.slot,
        prochaines_livraisons: s.deliveries.map((d) => formatDay(d.date)), lien: `/compte/abonnements/${s.code}`,
      })));
    }
    case "get_my_loyalty": {
      const [u, tx] = await Promise.all([
        db.user.findUnique({ where: { id: userId }, select: { loyaltyPoints: true } }),
        db.loyaltyTransaction.findMany({ where: { userId }, orderBy: { createdAt: "desc" }, take: 5 }),
      ]);
      return JSON.stringify({ points: u?.loyaltyPoints ?? 0, derniers_mouvements: tx.map((t) => ({ date: formatDateTime(t.createdAt), points: t.points, motif: t.reason })) });
    }
    default:
      return `Outil inconnu : ${name}`;
  }
}

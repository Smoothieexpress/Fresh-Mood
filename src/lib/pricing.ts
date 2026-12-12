/**
 * Calcul des prix — logique PURE (sans base de données), testée unitairement.
 * Le serveur appelle cette fonction avec les produits, la zone et le code promo
 * lus en base : les montants envoyés par le navigateur ne sont jamais utilisés.
 */

export type CartLineInput = {
  productId: string;
  quantity: number;
  optionIds: string[];
  note?: string;
};

export type PricingOption = {
  id: string;
  name: string;
  priceDelta: number;
  isAvailable: boolean;
};

export type PricingGroup = {
  id: string;
  name: string;
  minSelect: number;
  maxSelect: number;
  options: PricingOption[];
};

export type PricingProduct = {
  id: string;
  name: string;
  price: number;
  categoryId: string;
  isAvailable: boolean;
  isArchived: boolean;
  optionGroups: PricingGroup[];
};

export type PricingZone = {
  id: string;
  name: string;
  fee: number;
  minOrder: number;
  isActive: boolean;
};

export type PricingPromo = {
  id: string;
  code: string;
  type: "PERCENT" | "FIXED";
  value: number;
  minOrder: number;
  startsAt: Date | null;
  endsAt: Date | null;
  maxUses: number | null;
  usedCount: number;
  firstOrderOnly: boolean;
  categoryId: string | null;
  isActive: boolean;
};

export type PricedLine = {
  productId: string;
  productName: string;
  basePrice: number;
  unitPrice: number;
  quantity: number;
  lineTotal: number;
  categoryId: string;
  note?: string;
  options: { groupName: string; optionName: string; priceDelta: number }[];
};

export type Quote = {
  lines: PricedLine[];
  subtotal: number;
  discount: number;
  loyaltyDiscount: number;
  loyaltyPointsUsed: number;
  deliveryFee: number;
  total: number;
  promo: PricingPromo | null;
  zone: PricingZone | null;
};

export type QuoteResult =
  | { ok: true; quote: Quote; warnings: string[] }
  | { ok: false; errors: string[] };

export const MAX_QTY_PER_LINE = 50;
export const MAX_LINES = 30;

export function priceCart(params: {
  lines: CartLineInput[];
  products: PricingProduct[];
  fulfillment: "DELIVERY" | "PICKUP";
  zone: PricingZone | null;
  promo: PricingPromo | null;
  isFirstOrder: boolean;
  now?: Date;
  /** Points de fidélité : solde du client et règles ; `use` = le client veut les utiliser. */
  loyalty?: { use: boolean; balance: number; pointValue: number; minRedeem: number; maxPercent: number } | null;
}): QuoteResult {
  const { lines, products, fulfillment, zone, isFirstOrder } = params;
  const now = params.now ?? new Date();
  const errors: string[] = [];
  const warnings: string[] = [];

  if (lines.length === 0) return { ok: false, errors: ["Ton panier est vide."] };
  if (lines.length > MAX_LINES) return { ok: false, errors: ["Trop d'articles dans le panier."] };

  const byId = new Map(products.map((p) => [p.id, p]));
  const priced: PricedLine[] = [];

  for (const line of lines) {
    const product = byId.get(line.productId);
    if (!product || product.isArchived) {
      errors.push("Un produit du panier n'existe plus.");
      continue;
    }
    if (!product.isAvailable) {
      errors.push(`« ${product.name} » n'est plus disponible.`);
      continue;
    }
    const qty = line.quantity;
    if (!Number.isInteger(qty) || qty < 1 || qty > MAX_QTY_PER_LINE) {
      errors.push(`Quantité invalide pour « ${product.name} ».`);
      continue;
    }

    const chosen = new Set(line.optionIds);
    if (chosen.size !== line.optionIds.length) {
      errors.push(`Option en double pour « ${product.name} ».`);
      continue;
    }
    const options: PricedLine["options"] = [];
    let delta = 0;
    let lineOk = true;
    const known = new Set<string>();

    for (const group of product.optionGroups) {
      const picked = group.options.filter((o) => chosen.has(o.id));
      picked.forEach((o) => known.add(o.id));
      if (picked.length < group.minSelect) {
        errors.push(`« ${product.name} » : choisis au moins ${group.minSelect} option(s) dans « ${group.name} ».`);
        lineOk = false;
      }
      if (picked.length > group.maxSelect) {
        errors.push(`« ${product.name} » : ${group.maxSelect} option(s) maximum dans « ${group.name} ».`);
        lineOk = false;
      }
      for (const o of picked) {
        if (!o.isAvailable) {
          errors.push(`« ${o.name} » n'est plus disponible.`);
          lineOk = false;
        }
        delta += o.priceDelta;
        options.push({ groupName: group.name, optionName: o.name, priceDelta: o.priceDelta });
      }
    }
    if ([...chosen].some((id) => !known.has(id))) {
      errors.push(`Les options de « ${product.name} » ont changé : retire-le du panier et choisis à nouveau.`);
      lineOk = false;
    }
    if (!lineOk) continue;

    const unitPrice = product.price + delta;
    priced.push({
      productId: product.id,
      productName: product.name,
      basePrice: product.price,
      unitPrice,
      quantity: qty,
      lineTotal: unitPrice * qty,
      categoryId: product.categoryId,
      note: line.note?.slice(0, 300) || undefined,
      options,
    });
  }

  if (errors.length) return { ok: false, errors };

  const subtotal = priced.reduce((s, l) => s + l.lineTotal, 0);

  // Livraison
  let deliveryFee = 0;
  if (fulfillment === "DELIVERY") {
    if (!zone || !zone.isActive) return { ok: false, errors: ["Choisis une zone de livraison disponible."] };
    if (subtotal < zone.minOrder) {
      return {
        ok: false,
        errors: [`Minimum de commande pour ${zone.name} : ${zone.minOrder} F.`],
      };
    }
    deliveryFee = zone.fee;
  }

  // Code promo
  let discount = 0;
  let promo = params.promo;
  if (promo) {
    const reason = promoProblem(promo, now, isFirstOrder);
    if (reason) {
      warnings.push(reason);
      promo = null;
    } else {
      const base = promo.categoryId
        ? priced.filter((l) => l.categoryId === promo!.categoryId).reduce((s, l) => s + l.lineTotal, 0)
        : subtotal;
      if (subtotal < promo.minOrder) {
        warnings.push(`Ce code demande ${promo.minOrder} F d'achats minimum.`);
        promo = null;
      } else if (base === 0) {
        warnings.push("Ce code ne s'applique à aucun article du panier.");
        promo = null;
      } else {
        discount =
          promo.type === "PERCENT"
            ? Math.round((base * Math.min(Math.max(promo.value, 0), 100)) / 100)
            : Math.min(promo.value, base);
      }
    }
  }

  // Fidélité : appliquée après le code promo, jamais sur les frais de livraison.
  let loyaltyDiscount = 0;
  let loyaltyPointsUsed = 0;
  if (params.loyalty?.use) {
    const r = loyaltyRedemption({ base: subtotal - discount, ...params.loyalty });
    if (r.points === 0 && params.loyalty.balance < params.loyalty.minRedeem) {
      warnings.push(`Il faut au moins ${params.loyalty.minRedeem} points pour les utiliser.`);
    }
    loyaltyDiscount = r.discount;
    loyaltyPointsUsed = r.points;
  }

  const total = subtotal - discount - loyaltyDiscount + deliveryFee;
  return {
    ok: true,
    warnings,
    quote: {
      lines: priced,
      subtotal,
      discount,
      loyaltyDiscount,
      loyaltyPointsUsed,
      deliveryFee,
      total,
      promo,
      zone: fulfillment === "DELIVERY" ? zone : null,
    },
  };
}

/**
 * Combien de points utiliser et quelle réduction en FCFA.
 * Plafonné au solde, à `maxPercent` % du montant et arrondi pour n'utiliser que des points entiers.
 */
export function loyaltyRedemption(p: { base: number; balance: number; pointValue: number; minRedeem: number; maxPercent: number }): {
  points: number;
  discount: number;
} {
  if (p.pointValue <= 0 || p.base <= 0 || p.balance < Math.max(1, p.minRedeem)) return { points: 0, discount: 0 };
  const cap = Math.floor((p.base * Math.min(Math.max(p.maxPercent, 0), 100)) / 100);
  const points = Math.min(p.balance, Math.floor(cap / p.pointValue));
  return { points, discount: points * p.pointValue };
}

/** Points gagnés pour un montant payé (hors livraison). */
export function loyaltyEarned(amountPaid: number, earnPer100: number): number {
  if (amountPaid <= 0 || earnPer100 <= 0) return 0;
  return Math.floor(amountPaid / 100) * earnPer100;
}

export function promoProblem(promo: PricingPromo, now: Date, isFirstOrder: boolean): string | null {
  if (!promo.isActive) return "Ce code promo n'est plus actif.";
  if (promo.startsAt && now < promo.startsAt) return "Ce code promo n'est pas encore valable.";
  if (promo.endsAt && now > promo.endsAt) return "Ce code promo a expiré.";
  if (promo.maxUses !== null && promo.usedCount >= promo.maxUses) return "Ce code promo a atteint sa limite d'utilisation.";
  if (promo.firstOrderOnly && !isFirstOrder) return "Ce code est réservé à une première commande.";
  return null;
}

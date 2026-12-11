import { describe, expect, it } from "vitest";
import { priceCart, type PricingProduct, type PricingPromo, type PricingZone } from "@/lib/pricing";

const bowl: PricingProduct = {
  id: "bowl", name: "Bowl", price: 3000, categoryId: "fit", isAvailable: true, isArchived: false,
  optionGroups: [
    { id: "g1", name: "Base", minSelect: 1, maxSelect: 1, options: [{ id: "riz", name: "Riz", priceDelta: 0, isAvailable: true }, { id: "salade", name: "Salade", priceDelta: 0, isAvailable: false }] },
    { id: "g2", name: "Suppléments", minSelect: 0, maxSelect: 2, options: [{ id: "oeuf", name: "Œuf", priceDelta: 300, isAvailable: true }, { id: "avocat", name: "Avocat", priceDelta: 500, isAvailable: true }, { id: "x", name: "X", priceDelta: 100, isAvailable: true }] },
  ],
};
const juice: PricingProduct = { id: "jus", name: "Jus", price: 700, categoryId: "drinks", isAvailable: true, isArchived: false, optionGroups: [] };
const zone: PricingZone = { id: "z", name: "Cotonou", fee: 1000, minOrder: 2000, isActive: true };
const promo = (p: Partial<PricingPromo> = {}): PricingPromo => ({ id: "p", code: "TEST", type: "PERCENT", value: 10, minOrder: 0, startsAt: null, endsAt: null, maxUses: null, usedCount: 0, firstOrderOnly: false, categoryId: null, isActive: true, ...p });
const base = { products: [bowl, juice], fulfillment: "DELIVERY" as const, zone, promo: null, isFirstOrder: true };

describe("priceCart", () => {
  it("calcule sous-total, suppléments et livraison", () => {
    const r = priceCart({ ...base, lines: [{ productId: "bowl", quantity: 2, optionIds: ["riz", "oeuf"] }, { productId: "jus", quantity: 1, optionIds: [] }] });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.quote.lines[0].unitPrice).toBe(3300);
    expect(r.quote.subtotal).toBe(3300 * 2 + 700);
    expect(r.quote.deliveryFee).toBe(1000);
    expect(r.quote.total).toBe(7300 + 1000);
  });

  it("ignore les prix venant du navigateur (seuls les ids comptent)", () => {
    const r = priceCart({ ...base, lines: [{ productId: "jus", quantity: 3, optionIds: [], unitPrice: 1 } as never] });
    expect(r.ok && r.quote.subtotal).toBe(2100);
  });

  it("refuse un produit indisponible ou archivé", () => {
    expect(priceCart({ ...base, products: [{ ...juice, isAvailable: false }], lines: [{ productId: "jus", quantity: 1, optionIds: [] }] }).ok).toBe(false);
    expect(priceCart({ ...base, products: [{ ...juice, isArchived: true }], lines: [{ productId: "jus", quantity: 1, optionIds: [] }] }).ok).toBe(false);
  });

  it("vérifie les choix obligatoires, le maximum et les options épuisées", () => {
    expect(priceCart({ ...base, lines: [{ productId: "bowl", quantity: 1, optionIds: [] }] }).ok).toBe(false);
    expect(priceCart({ ...base, lines: [{ productId: "bowl", quantity: 1, optionIds: ["riz", "oeuf", "avocat", "x"] }] }).ok).toBe(false);
    expect(priceCart({ ...base, lines: [{ productId: "bowl", quantity: 1, optionIds: ["salade"] }] }).ok).toBe(false);
  });

  it("refuse une option d'un autre produit, en double, ou une quantité invalide", () => {
    expect(priceCart({ ...base, lines: [{ productId: "bowl", quantity: 1, optionIds: ["riz", "inconnue"] }] }).ok).toBe(false);
    expect(priceCart({ ...base, lines: [{ productId: "bowl", quantity: 1, optionIds: ["riz", "oeuf", "oeuf"] }] }).ok).toBe(false);
    for (const q of [0, -1, 51, 1.5]) {
      const r = priceCart({ ...base, fulfillment: "PICKUP", zone: null, lines: [{ productId: "jus", quantity: q, optionIds: [] }] });
      expect(r.ok).toBe(false);
    }
  });

  it("applique le minimum de commande de la zone et exige une zone active", () => {
    expect(priceCart({ ...base, lines: [{ productId: "jus", quantity: 1, optionIds: [] }] }).ok).toBe(false);
    expect(priceCart({ ...base, zone: { ...zone, isActive: false }, lines: [{ productId: "bowl", quantity: 1, optionIds: ["riz"] }] }).ok).toBe(false);
    const pickup = priceCart({ ...base, fulfillment: "PICKUP", zone: null, lines: [{ productId: "jus", quantity: 1, optionIds: [] }] });
    expect(pickup.ok && pickup.quote.deliveryFee).toBe(0);
  });

  it("applique les codes promo : pourcentage, montant fixe, gamme, limites", () => {
    const lines = [{ productId: "bowl", quantity: 1, optionIds: ["riz"] }, { productId: "jus", quantity: 2, optionIds: [] }];
    const pct = priceCart({ ...base, lines, promo: promo() });
    expect(pct.ok && pct.quote.discount).toBe(440);
    const fixed = priceCart({ ...base, lines, promo: promo({ type: "FIXED", value: 99999 }) });
    expect(fixed.ok && fixed.quote.discount).toBe(4400); // jamais plus que le panier
    const cat = priceCart({ ...base, lines, promo: promo({ categoryId: "drinks", value: 50 }) });
    expect(cat.ok && cat.quote.discount).toBe(700);
    const expired = priceCart({ ...base, lines, promo: promo({ endsAt: new Date(Date.now() - 1000) }) });
    expect(expired.ok && expired.quote.discount).toBe(0);
    expect(expired.ok && expired.warnings.length).toBe(1);
    const used = priceCart({ ...base, lines, promo: promo({ maxUses: 5, usedCount: 5 }) });
    expect(used.ok && used.quote.discount).toBe(0);
    const first = priceCart({ ...base, lines, isFirstOrder: false, promo: promo({ firstOrderOnly: true }) });
    expect(first.ok && first.quote.discount).toBe(0);
  });

  it("refuse un panier vide", () => {
    expect(priceCart({ ...base, lines: [] }).ok).toBe(false);
  });
});

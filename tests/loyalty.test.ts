import { describe, expect, it } from "vitest";
import { loyaltyEarned, loyaltyRedemption, priceCart, type PricingProduct } from "@/lib/pricing";

const juice: PricingProduct = { id: "jus", name: "Jus", price: 2000, categoryId: "drinks", isAvailable: true, isArchived: false, optionGroups: [] };
const rules = { pointValue: 5, minRedeem: 100, maxPercent: 50 };

describe("fidélité", () => {
  it("gagne 1 point par tranche de 100 F, arrondi vers le bas", () => {
    expect(loyaltyEarned(3450, 1)).toBe(34);
    expect(loyaltyEarned(99, 1)).toBe(0);
    expect(loyaltyEarned(5000, 2)).toBe(100);
    expect(loyaltyEarned(5000, 0)).toBe(0);
  });

  it("n'utilise rien sous le seuil minimum", () => {
    expect(loyaltyRedemption({ base: 5000, balance: 99, ...rules })).toEqual({ points: 0, discount: 0 });
  });

  it("plafonne au solde et au pourcentage maximum du panier", () => {
    expect(loyaltyRedemption({ base: 10000, balance: 300, ...rules })).toEqual({ points: 300, discount: 1500 });
    // 50 % de 2 000 F = 1 000 F = 200 points max
    expect(loyaltyRedemption({ base: 2000, balance: 5000, ...rules })).toEqual({ points: 200, discount: 1000 });
  });

  it("s'applique dans le devis serveur, après le code promo, jamais sur la livraison", () => {
    const zone = { id: "z", name: "Cotonou", fee: 1000, minOrder: 0, isActive: true };
    const r = priceCart({
      lines: [{ productId: "jus", quantity: 2, optionIds: [] }],
      products: [juice], fulfillment: "DELIVERY", zone, promo: null, isFirstOrder: false,
      loyalty: { use: true, balance: 1000, ...rules },
    });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.quote.loyaltyDiscount).toBe(2000); // 50 % de 4 000 F
    expect(r.quote.loyaltyPointsUsed).toBe(400);
    expect(r.quote.total).toBe(4000 - 2000 + 1000);
  });

  it("ne touche à rien si le client ne demande pas à utiliser ses points", () => {
    const r = priceCart({ lines: [{ productId: "jus", quantity: 1, optionIds: [] }], products: [juice], fulfillment: "PICKUP", zone: null, promo: null, isFirstOrder: false, loyalty: { use: false, balance: 1000, ...rules } });
    expect(r.ok && r.quote.loyaltyDiscount).toBe(0);
  });
});

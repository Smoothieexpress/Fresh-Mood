import { describe, expect, it } from "vitest";
import { normalizePhone } from "@/lib/phone";
import { allowedNextStatuses } from "@/lib/order-status";

describe("normalizePhone", () => {
  it.each([
    ["01 97 12 34 56", "+2290197123456"],
    ["+229 01 97 12 34 56", "+2290197123456"],
    ["0022901971234 56", "+2290197123456"],
    ["97123456", "+2290197123456"],
    ["+229 97 12 34 56", "+2290197123456"],
    ["+33 6 12 34 56 78", "+33612345678"],
  ])("%s → %s", (input, out) => expect(normalizePhone(input)).toBe(out));

  it.each(["", "abc", "12345", "+229 123"])("rejette %s", (input) => expect(normalizePhone(input)).toBeNull());
});

describe("transitions de statut", () => {
  it("ne confirme pas une commande en attente de paiement non payée", () => {
    expect(allowedNextStatuses("PAYMENT_PENDING", "DELIVERY", false)).toEqual(["CANCELLED"]);
    expect(allowedNextStatuses("PAYMENT_PENDING", "DELIVERY", true)).toContain("CONFIRMED");
  });
  it("un retrait passe de prête à livrée sans livraison", () => {
    expect(allowedNextStatuses("READY", "PICKUP", false)).toContain("DELIVERED");
    expect(allowedNextStatuses("READY", "PICKUP", false)).not.toContain("OUT_FOR_DELIVERY");
  });
  it("une commande livrée non payée ne peut pas être remboursée", () => {
    expect(allowedNextStatuses("DELIVERED", "DELIVERY", false)).toEqual([]);
  });
});

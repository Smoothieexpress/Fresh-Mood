import { describe, expect, it } from "vitest";
import { allowedSubTransitions, beninWeekday, deliverySchedule, earliestStart, parseBeninDate, planDeliveries, toInputDate } from "@/lib/subscriptions";

describe("abonnements", () => {
  it("parse une date au fuseau du Bénin et refuse les dates invalides", () => {
    const d = parseBeninDate("2027-01-04")!;
    expect(d.toISOString()).toBe("2027-01-03T23:00:00.000Z");
    expect(toInputDate(d)).toBe("2027-01-04");
    expect(beninWeekday(d)).toBe(1); // lundi
    expect(parseBeninDate("2027-02-30")).toBeNull();
    expect(parseBeninDate("abc")).toBeNull();
  });

  it("planifie uniquement les jours choisis et respecte les dates sautées", () => {
    const start = parseBeninDate("2027-01-04")!; // lundi
    const days = deliverySchedule(start, [1, 3, 5], 5).map(toInputDate);
    expect(days).toEqual(["2027-01-04", "2027-01-06", "2027-01-08", "2027-01-11", "2027-01-13"]);
    const skipped = deliverySchedule(start, [1, 3, 5], 2, [parseBeninDate("2027-01-06")!]).map(toInputDate);
    expect(skipped).toEqual(["2027-01-04", "2027-01-08"]);
  });

  it("calcule le nombre de livraisons et le premier jour possible (J+2)", () => {
    expect(planDeliveries({ daysPerWeek: 5, weeks: 4 })).toBe(20);
    expect(toInputDate(earliestStart(new Date("2027-01-04T22:30:00Z")))).toBe("2027-01-06"); // 23h30 au Bénin le 4 → J+2
  });

  it("n'autorise que les transitions prévues", () => {
    expect(allowedSubTransitions("PENDING_PAYMENT")).toEqual(["ACTIVE", "CANCELLED"]);
    expect(allowedSubTransitions("CANCELLED")).toEqual([]);
  });
});

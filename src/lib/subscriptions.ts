/**
 * Abonnements — logique PURE (testée unitairement) : calendrier des livraisons.
 * Les jours sont calculés à l'heure du Bénin (UTC+1, sans heure d'été).
 */
import type { SubscriptionStatus } from "@/generated/prisma/enums";

export const SUB_STATUS_LABELS: Record<SubscriptionStatus, string> = {
  PENDING_PAYMENT: "En attente de paiement",
  ACTIVE: "Actif",
  PAUSED: "En pause",
  CANCELLED: "Annulé",
  COMPLETED: "Terminé",
};

export const WEEKDAYS = ["Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi", "Dimanche"] as const;
export const SLOTS = { midi: "Midi (11 h 30 – 13 h 30)", soir: "Soir (18 h – 20 h)" } as const;

const BENIN_OFFSET_MS = 60 * 60 * 1000;

/** Date « jour » (minuit au Bénin, renvoyée en UTC) pour un instant donné. */
export function beninDay(d: Date): Date {
  const local = new Date(d.getTime() + BENIN_OFFSET_MS);
  return new Date(Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate()) - BENIN_OFFSET_MS);
}

/** 1 = lundi … 7 = dimanche, au Bénin. */
export function beninWeekday(day: Date): number {
  const local = new Date(day.getTime() + BENIN_OFFSET_MS);
  return ((local.getUTCDay() + 6) % 7) + 1;
}

export function addDays(day: Date, n: number): Date {
  return new Date(day.getTime() + n * 86400_000);
}

/**
 * Liste des jours de livraison : `count` jours tombant sur les jours de semaine choisis,
 * à partir de `start` (inclus), en sautant les dates déjà prises (pauses → report).
 */
export function deliverySchedule(start: Date, weekdays: number[], count: number, skip: Date[] = []): Date[] {
  const days = [...new Set(weekdays)].filter((w) => w >= 1 && w <= 7);
  if (days.length === 0 || count <= 0) return [];
  const skipped = new Set(skip.map((d) => beninDay(d).getTime()));
  const out: Date[] = [];
  let d = beninDay(start);
  for (let guard = 0; out.length < count && guard < 800; guard++, d = addDays(d, 1)) {
    if (days.includes(beninWeekday(d)) && !skipped.has(d.getTime())) out.push(d);
  }
  return out;
}

/** Nombre total de livraisons d'une formule. */
export function planDeliveries(plan: { daysPerWeek: number; weeks: number }): number {
  return Math.max(0, plan.daysPerWeek) * Math.max(0, plan.weeks);
}

/** Premier jour possible : on laisse au moins 24 h à la cuisine. */
export function earliestStart(now: Date): Date {
  return addDays(beninDay(now), 2);
}

/** "2027-01-15" → minuit à cette date au Bénin (UTC). null si invalide. */
export function parseBeninDate(value: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!m) return null;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const utc = Date.UTC(y, mo - 1, d);
  const check = new Date(utc);
  if (check.getUTCFullYear() !== y || check.getUTCMonth() !== mo - 1 || check.getUTCDate() !== d) return null;
  return new Date(utc - BENIN_OFFSET_MS);
}

/** Minuit Bénin → "2027-01-15" (pour les champs date). */
export function toInputDate(day: Date): string {
  return new Date(day.getTime() + BENIN_OFFSET_MS).toISOString().slice(0, 10);
}

/** « lundi 15 janvier » à l'heure du Bénin. */
export function formatDay(day: Date): string {
  return day.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", timeZone: "Africa/Porto-Novo" });
}

/** Transitions de statut autorisées côté Fresh Mood. */
export function allowedSubTransitions(from: SubscriptionStatus): SubscriptionStatus[] {
  switch (from) {
    case "PENDING_PAYMENT": return ["ACTIVE", "CANCELLED"];
    case "ACTIVE": return ["PAUSED", "COMPLETED", "CANCELLED"];
    case "PAUSED": return ["ACTIVE", "CANCELLED"];
    default: return [];
  }
}

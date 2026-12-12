import "server-only";
import { db } from "./db";

export const SETTING_DEFAULTS = {
  whatsappNumber: "", // ex. 22901XXXXXXXX (sans +), vide = bouton masqué
  cashOnDelivery: "true",
  pickupEnabled: "true",
  pickupAddress: "",
  instagramUrl: "",
  tiktokUrl: "",
  facebookUrl: "",
  smsOrderUpdates: "true", // SMS au client à chaque étape de la commande
  // Fidélité (valeurs entières, modifiables dans Admin → Réglages)
  loyaltyEnabled: "true",
  loyaltyEarnPer100: "1", // points gagnés par tranche de 100 F payés (hors livraison)
  loyaltyPointValue: "5", // valeur d'un point en FCFA
  loyaltyMinRedeem: "100", // points minimum pour utiliser son solde
  loyaltyMaxPercent: "50", // part maximale du panier payable en points
  // Assistant IA
  assistantEnabled: "true",
  assistantDailyLimitUser: "15", // questions par jour pour un client connecté
  assistantDailyLimitVisitor: "5", // questions par jour pour un visiteur
  assistantDailyBudget: "300", // questions par jour pour tout le site (garde-fou de coût)
  assistantNotes: "", // infos libres données par le fondateur à l'assistant (horaires, nouveautés…)
} as const;

export const BOOLEAN_SETTINGS = ["cashOnDelivery", "pickupEnabled", "smsOrderUpdates", "loyaltyEnabled", "assistantEnabled"] as const;
export const INTEGER_SETTINGS = [
  "loyaltyEarnPer100", "loyaltyPointValue", "loyaltyMinRedeem", "loyaltyMaxPercent",
  "assistantDailyLimitUser", "assistantDailyLimitVisitor", "assistantDailyBudget",
] as const;

export type SettingKey = keyof typeof SETTING_DEFAULTS;
export type Settings = Record<SettingKey, string>;

export async function getSettings(): Promise<Settings> {
  const rows = await db.setting.findMany();
  const out = { ...SETTING_DEFAULTS } as Settings;
  for (const r of rows) if (r.key in out) out[r.key as SettingKey] = r.value;
  return out;
}

/** « live » seulement si PAYMENT_MODE=live ET les trois clés KKiaPay sont présentes. */
export function paymentMode(): "demo" | "live" {
  const keys = process.env.KKIAPAY_PUBLIC_KEY && process.env.KKIAPAY_PRIVATE_KEY && process.env.KKIAPAY_SECRET_KEY;
  return process.env.PAYMENT_MODE === "live" && keys ? "live" : "demo";
}

export function intSetting(settings: Settings, key: SettingKey, fallback = 0): number {
  const n = Number.parseInt(settings[key], 10);
  return Number.isFinite(n) && n >= 0 ? n : fallback;
}

export type LoyaltyConfig = { enabled: boolean; earnPer100: number; pointValue: number; minRedeem: number; maxPercent: number };

export function loyaltyConfig(settings: Settings): LoyaltyConfig {
  return {
    enabled: settings.loyaltyEnabled === "true",
    earnPer100: intSetting(settings, "loyaltyEarnPer100", 1),
    pointValue: intSetting(settings, "loyaltyPointValue", 5),
    minRedeem: intSetting(settings, "loyaltyMinRedeem", 100),
    maxPercent: Math.min(100, intSetting(settings, "loyaltyMaxPercent", 50)),
  };
}

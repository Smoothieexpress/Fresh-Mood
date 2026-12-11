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
} as const;

export type SettingKey = keyof typeof SETTING_DEFAULTS;
export type Settings = Record<SettingKey, string>;

export async function getSettings(): Promise<Settings> {
  const rows = await db.setting.findMany();
  const out = { ...SETTING_DEFAULTS } as Settings;
  for (const r of rows) if (r.key in out) out[r.key as SettingKey] = r.value;
  return out;
}

export function paymentMode(): "demo" | "live" {
  return process.env.PAYMENT_MODE === "live" ? "live" : "demo";
}

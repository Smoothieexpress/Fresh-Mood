"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { createSession, destroySession, hashPassword, verifyPassword } from "@/lib/auth";
import { db } from "@/lib/db";
import { normalizePhone } from "@/lib/phone";
import { isStaff } from "@/lib/permissions";

export type AuthState = { error?: string; values?: Record<string, string> };

function safeNext(next: FormDataEntryValue | null) {
  const s = typeof next === "string" ? next : "";
  return s.startsWith("/") && !s.startsWith("//") ? s : null;
}

// Limitation simple des essais (mémoire du processus). À remplacer par un stockage partagé si plusieurs serveurs.
const attempts = new Map<string, { n: number; until: number }>();
function tooMany(key: string) {
  const a = attempts.get(key);
  return !!a && a.n >= 5 && a.until > Date.now();
}
function fail(key: string) {
  const a = attempts.get(key);
  const n = a && a.until > Date.now() ? a.n + 1 : 1;
  attempts.set(key, { n, until: Date.now() + 15 * 60_000 });
}

let dummy: Promise<string> | null = null;
function dummyHash() {
  dummy ??= hashPassword("fresh-mood-dummy-password");
  return dummy;
}

export async function loginAction(_prev: AuthState, form: FormData): Promise<AuthState> {
  const rawPhone = String(form.get("phone") ?? "");
  const values = { phone: rawPhone };
  const phone = normalizePhone(rawPhone);
  const password = String(form.get("password") ?? "");
  if (!phone || !password) return { error: "Numéro ou mot de passe incorrect.", values };
  if (tooMany(phone)) return { error: "Trop d'essais. Réessaie dans 15 minutes.", values };
  const user = await db.user.findUnique({ where: { phone } });
  // On vérifie même si l'utilisateur n'existe pas pour ne pas révéler les comptes existants.
  const ok = await verifyPassword(user?.passwordHash ?? (await dummyHash()), password);
  if (!user || !ok || !user.isActive) {
    fail(phone);
    return { error: "Numéro ou mot de passe incorrect.", values };
  }
  attempts.delete(phone);
  await createSession(user.id);
  redirect(safeNext(form.get("suite")) ?? (isStaff(user.role) ? "/admin" : "/compte"));
}

const registerSchema = z.object({
  name: z.string().trim().min(2, "Indique ton nom.").max(80),
  phone: z.string().trim().min(8, "Numéro invalide."),
  email: z.union([z.literal(""), z.email("Email invalide.")]),
  password: z.string().min(8, "Le mot de passe doit faire au moins 8 caractères.").max(200),
  marketing: z.string().optional(),
});

export async function registerAction(_prev: AuthState, form: FormData): Promise<AuthState> {
  const values = { name: String(form.get("name") ?? ""), phone: String(form.get("phone") ?? ""), email: String(form.get("email") ?? "") };
  const parsed = registerSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Formulaire invalide.", values };
  const phone = normalizePhone(parsed.data.phone);
  if (!phone) return { error: "Numéro de téléphone invalide (ex. : 01 97 00 00 00).", values };
  const email = parsed.data.email ? parsed.data.email.toLowerCase() : null;
  const exists = await db.user.findFirst({ where: { OR: [{ phone }, ...(email ? [{ email }] : [])] } });
  if (exists) return { error: "Un compte existe déjà avec ce numéro ou cet email. Connecte-toi.", values };
  const marketing = parsed.data.marketing === "on";
  const user = await db.user.create({
    data: {
      name: parsed.data.name,
      phone,
      email,
      passwordHash: await hashPassword(parsed.data.password),
      marketingConsent: marketing,
      consentAt: marketing ? new Date() : null,
    },
  });
  // Rattache les commandes passées sans compte avec ce numéro.
  await db.order.updateMany({ where: { customerPhone: phone, userId: null }, data: { userId: user.id } });
  await createSession(user.id);
  redirect(safeNext(form.get("suite")) ?? "/compte");
}

export async function logoutAction() {
  await destroySession();
  redirect("/");
}

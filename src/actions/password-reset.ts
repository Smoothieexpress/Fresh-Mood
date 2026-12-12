"use server";

import { createHash, randomInt, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { audit, createSession, hashPassword } from "@/lib/auth";
import { db } from "@/lib/db";
import { notify } from "@/lib/notifications";
import { normalizePhone } from "@/lib/phone";
import { smsProvider } from "@/lib/sms";

const CODE_TTL_MIN = 10;
const MAX_CODES_PER_HOUR = 3;
const MAX_ATTEMPTS = 5;

function codeHash(userId: string, code: string) {
  return createHash("sha256").update(`${userId}:${code}`).digest("hex");
}

export type ResetState = { step: "phone" | "code" | "done"; phone?: string; error?: string; info?: string };

const GENERIC = "Si un compte existe avec ce numéro, tu vas recevoir un code par SMS.";

export async function requestResetCodeAction(_: ResetState, form: FormData): Promise<ResetState> {
  const phone = normalizePhone(String(form.get("phone") ?? ""));
  if (!phone) return { step: "phone", error: "Numéro invalide (ex. : 01 97 00 00 00)." };
  if (smsProvider() === "none") {
    return { step: "phone", error: "L'envoi de SMS n'est pas encore activé. Contacte-nous sur WhatsApp depuis le numéro de ton compte : l'équipe réinitialise ton mot de passe." };
  }
  const user = await db.user.findUnique({ where: { phone } });
  // Même réponse que le compte existe ou non : on ne révèle pas qui est inscrit.
  if (user?.isActive) {
    const recent = await db.passwordResetCode.count({ where: { userId: user.id, createdAt: { gt: new Date(Date.now() - 3600_000) } } });
    if (recent < MAX_CODES_PER_HOUR) {
      const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
      await db.passwordResetCode.create({
        data: { userId: user.id, codeHash: codeHash(user.id, code), expiresAt: new Date(Date.now() + CODE_TTL_MIN * 60_000) },
      });
      await notify({
        to: phone,
        template: "password.reset",
        body: `Fresh Mood : ton code est ${code} (valable ${CODE_TTL_MIN} min). Ne le donne à personne, même à notre équipe.`,
        userId: user.id,
      });
    }
  }
  return { step: "code", phone, info: GENERIC };
}

const resetSchema = z.object({
  phone: z.string().min(8).max(30),
  code: z.string().trim().regex(/^\d{6}$/, "Le code contient 6 chiffres."),
  password: z.string().min(10, "Le mot de passe doit faire au moins 10 caractères.").max(200),
  confirm: z.string(),
});

export async function resetPasswordAction(prev: ResetState, form: FormData): Promise<ResetState> {
  const parsed = resetSchema.safeParse({
    phone: form.get("phone"),
    code: form.get("code"),
    password: form.get("password"),
    confirm: form.get("confirm"),
  });
  const phoneRaw = String(form.get("phone") ?? "");
  if (!parsed.success) return { step: "code", phone: phoneRaw, error: parsed.error.issues[0].message };
  if (parsed.data.password !== parsed.data.confirm) return { step: "code", phone: phoneRaw, error: "Les deux mots de passe ne correspondent pas." };
  const phone = normalizePhone(parsed.data.phone);
  const invalid: ResetState = { step: "code", phone: phoneRaw, error: "Code incorrect ou expiré." };
  if (!phone) return invalid;
  const user = await db.user.findUnique({ where: { phone } });
  if (!user?.isActive) return invalid;
  const entry = await db.passwordResetCode.findFirst({
    where: { userId: user.id, usedAt: null, expiresAt: { gt: new Date() } },
    orderBy: { createdAt: "desc" },
  });
  if (!entry || entry.attempts >= MAX_ATTEMPTS) return invalid;
  const a = Buffer.from(entry.codeHash, "hex");
  const b = Buffer.from(codeHash(user.id, parsed.data.code), "hex");
  if (a.length !== b.length || !timingSafeEqual(a, b)) {
    await db.passwordResetCode.update({ where: { id: entry.id }, data: { attempts: { increment: 1 } } });
    return invalid;
  }
  // Usage unique, même en cas de double envoi.
  const used = await db.passwordResetCode.updateMany({ where: { id: entry.id, usedAt: null }, data: { usedAt: new Date() } });
  if (used.count === 0) return invalid;
  await db.user.update({ where: { id: user.id }, data: { passwordHash: await hashPassword(parsed.data.password) } });
  await db.session.deleteMany({ where: { userId: user.id } }); // déconnecte tous les appareils
  await createSession(user.id);
  await audit(user.id, "user.password_reset", "user", user.id);
  return { step: "done" };
}

"use server";

import { z } from "zod";
import { db } from "@/lib/db";
import { normalizePhone } from "@/lib/phone";

export type NewsletterState = { ok?: boolean; error?: string };

export async function subscribeNewsletter(_prev: NewsletterState, form: FormData): Promise<NewsletterState> {
  const parsed = z
    .object({ contact: z.string().trim().min(5).max(120), consent: z.literal("on") })
    .safeParse({ contact: form.get("contact"), consent: form.get("consent") });
  if (!parsed.success) return { error: "Indique ton email ou ton numéro et coche la case de consentement." };

  const raw = parsed.data.contact;
  const contact = raw.includes("@")
    ? z.email().safeParse(raw.toLowerCase()).data
    : normalizePhone(raw) ?? undefined;
  if (!contact) return { error: "Email ou numéro invalide." };

  await db.newsletterSubscriber.upsert({
    where: { contact },
    create: { contact },
    update: { unsubscribedAt: null, consentAt: new Date() },
  });
  return { ok: true };
}

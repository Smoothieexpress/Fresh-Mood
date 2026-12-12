"use server";

import { confirmKkiapayPayment } from "@/lib/payments";

import { isAllowedImageUrl } from "@/lib/uploads";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { audit, hashPassword, requirePermission } from "@/lib/auth";
import { db } from "@/lib/db";
import { slugify } from "@/lib/format";
import { changeOrderStatus } from "@/lib/orders";
import { normalizePhone } from "@/lib/phone";
import { BOOLEAN_SETTINGS, INTEGER_SETTINGS, SETTING_DEFAULTS, type SettingKey } from "@/lib/settings";
import type { OrderStatus, Role } from "@/generated/prisma/enums";

export type FormState = { ok?: boolean; error?: string; message?: string };

const ORDER_STATUSES = [
  "PENDING_CONFIRMATION", "CONFIRMED", "PAYMENT_PENDING", "PREPARING", "READY",
  "OUT_FOR_DELIVERY", "DELIVERED", "CANCELLED", "REFUNDED",
] as const;

// ───────────── Commandes ─────────────

export async function setOrderStatusAction(form: FormData) {
  const to = z.enum(ORDER_STATUSES).parse(form.get("to"));
  const orderId = z.string().min(1).parse(form.get("orderId"));
  // La cuisine ne peut faire avancer que la préparation.
  const kitchenOnly = to === "PREPARING" || to === "READY";
  const user = await requirePermission(kitchenOnly ? "kitchen.update" : "orders.manage");
  const res = await changeOrderStatus({ orderId, to: to as OrderStatus, userId: user.id, note: String(form.get("note") ?? "") || undefined });
  if (res.ok) await audit(user.id, "order.status", "order", orderId, { to });
  revalidatePath("/admin", "layout");
  if (!res.ok) redirect(`${String(form.get("back") ?? "/admin/commandes")}?erreur=${encodeURIComponent(res.error)}`);
}

/** Enregistre un paiement reçu hors ligne (ex. transfert Mobile Money vérifié à la main). */
export async function markPaymentReceivedAction(form: FormData) {
  const user = await requirePermission("orders.manage");
  const orderId = z.string().min(1).parse(form.get("orderId"));
  const providerRef = z.string().trim().min(3, "Référence de transaction requise").max(80).safeParse(form.get("providerRef"));
  if (!providerRef.success) redirect(`/admin/commandes/${orderId}?erreur=${encodeURIComponent("Indique la référence de transaction.")}`);
  const order = await db.order.findUnique({ where: { id: orderId }, include: { payments: true } });
  if (!order) redirect("/admin/commandes");
  const pending = order.payments.find((p) => p.status === "PENDING");
  if (!pending) redirect(`/admin/commandes/${orderId}`);
  if (pending.provider === "kkiapay") {
    // Paiement en ligne : jamais validé à la main, toujours vérifié auprès de KKiaPay.
    const r = await confirmKkiapayPayment(orderId, providerRef.data, user.id);
    await audit(user.id, "payment.kkiapay_check", "order", orderId, { transactionId: providerRef.data, ok: r.ok });
    revalidatePath("/admin", "layout");
    redirect(`/admin/commandes/${orderId}${r.ok ? "" : `?erreur=${encodeURIComponent(r.error)}`}`);
  }
  await db.payment.update({
    where: { id: pending.id },
    data: { status: "SUCCEEDED", providerRef: providerRef.data, rawEvent: { manual: true, by: user.id, at: new Date().toISOString() } },
  });
  await audit(user.id, "payment.manual_success", "order", orderId, { providerRef: providerRef.data, amount: pending.amount });
  revalidatePath("/admin", "layout");
  redirect(`/admin/commandes/${orderId}`);
}

// ───────────── Catalogue ─────────────

const optionSchema = z.object({
  id: z.string().optional(),
  name: z.string().trim().min(1).max(60),
  priceDelta: z.number().int().min(0).max(1_000_000),
  isAvailable: z.boolean(),
});
const groupSchema = z.object({
  id: z.string().optional(),
  name: z.string().trim().min(1).max(60),
  minSelect: z.number().int().min(0).max(20),
  maxSelect: z.number().int().min(1).max(20),
  options: z.array(optionSchema).min(1).max(40),
});

const intOrNull = z.preprocess((v) => (v === "" || v === null ? null : Number(v)), z.number().int().min(0).nullable());
const floatOrNull = z.preprocess((v) => (v === "" || v === null ? null : Number(String(v).replace(",", "."))), z.number().min(0).max(10_000).nullable());
const list = z.preprocess((v) => String(v ?? "").split(",").map((s) => s.trim()).filter(Boolean), z.array(z.string().max(40)).max(20));

const productSchema = z.object({
  id: z.string().optional(),
  name: z.string().trim().min(2, "Nom trop court").max(100),
  slug: z.string().trim().max(80).optional(),
  categoryId: z.string().min(1, "Choisis une gamme"),
  price: z.preprocess((v) => Number(v), z.number().int("Prix en FCFA entiers").min(0).max(10_000_000)),
  description: z.string().trim().max(1000).optional(),
  portion: z.string().trim().max(40).optional(),
  prepMinutes: intOrNull,
  ingredients: z.string().trim().max(1000).optional(),
  allergens: list,
  goals: list,
  imageUrl: z.string().trim().max(400).refine(isAllowedImageUrl, "Image invalide").optional(),
  isAvailable: z.boolean(),
  isFeatured: z.boolean(),
  isNew: z.boolean(),
  position: z.preprocess((v) => Number(v || 0), z.number().int()),
  calories: intOrNull,
  proteinG: floatOrNull,
  carbsG: floatOrNull,
  fatG: floatOrNull,
  fiberG: floatOrNull,
  nutritionValidated: z.boolean(),
  groups: z.preprocess((v) => JSON.parse(String(v || "[]")), z.array(groupSchema).max(10)),
});

export async function saveProductAction(_prev: FormState, form: FormData): Promise<FormState> {
  const user = await requirePermission("catalog.manage");
  const raw = Object.fromEntries(form);
  let parsed;
  try {
    parsed = productSchema.safeParse({
      ...raw,
      isAvailable: form.get("isAvailable") === "on",
      isFeatured: form.get("isFeatured") === "on",
      isNew: form.get("isNew") === "on",
      nutritionValidated: form.get("nutritionValidated") === "on",
    });
  } catch {
    return { error: "Options de personnalisation illisibles." };
  }
  if (!parsed.success) {
    const i = parsed.error.issues[0];
    return { error: `${i?.path.join(".") || "Formulaire"} : ${i?.message}` };
  }
  const d = parsed.data;
  for (const g of d.groups) {
    if (g.minSelect > g.maxSelect) return { error: `« ${g.name} » : le minimum dépasse le maximum.` };
    if (g.minSelect > g.options.length) return { error: `« ${g.name} » : pas assez d'options pour le minimum demandé.` };
  }
  if (d.nutritionValidated && d.calories === null) return { error: "Renseigne au moins les calories avant de valider la nutrition." };

  const slug = slugify(d.slug || d.name);
  if (!slug) return { error: "Nom invalide." };
  const clash = await db.product.findFirst({ where: { slug, NOT: d.id ? { id: d.id } : undefined } });
  if (clash) return { error: "Un autre produit utilise déjà ce nom d'URL (slug)." };

  const data = {
    name: d.name, slug, categoryId: d.categoryId, price: d.price,
    description: d.description || null, portion: d.portion || null, prepMinutes: d.prepMinutes,
    ingredients: d.ingredients || null, allergens: d.allergens, goals: d.goals, imageUrl: d.imageUrl || null,
    isAvailable: d.isAvailable, isFeatured: d.isFeatured, isNew: d.isNew, position: d.position,
    calories: d.calories, proteinG: d.proteinG, carbsG: d.carbsG, fatG: d.fatG, fiberG: d.fiberG,
    nutritionValidated: d.nutritionValidated,
  };

  const id = await db.$transaction(async (tx) => {
    const product = d.id ? await tx.product.update({ where: { id: d.id }, data }) : await tx.product.create({ data });
    // On remplace les groupes d'options : les commandes passées gardent leur copie (OrderItemOption).
    await tx.optionGroup.deleteMany({ where: { productId: product.id } });
    for (const [gi, g] of d.groups.entries()) {
      await tx.optionGroup.create({
        data: {
          productId: product.id, name: g.name, position: gi, minSelect: g.minSelect, maxSelect: g.maxSelect,
          options: { create: g.options.map((o, oi) => ({ name: o.name, priceDelta: o.priceDelta, isAvailable: o.isAvailable, position: oi })) },
        },
      });
    }
    return product.id;
  });
  await audit(user.id, d.id ? "product.update" : "product.create", "product", id, { name: d.name, price: d.price });
  revalidatePath("/", "layout");
  redirect(`/admin/produits/${id}?enregistre=1`);
}

export async function toggleProductAction(form: FormData) {
  const user = await requirePermission("catalog.manage");
  const id = z.string().parse(form.get("id"));
  const field = z.enum(["isAvailable", "isArchived"]).parse(form.get("field"));
  const p = await db.product.findUniqueOrThrow({ where: { id } });
  await db.product.update({ where: { id }, data: { [field]: !p[field] } });
  await audit(user.id, `product.${field}`, "product", id, { value: !p[field] });
  revalidatePath("/", "layout");
}

export async function saveCategoryAction(_prev: FormState, form: FormData): Promise<FormState> {
  const user = await requirePermission("catalog.manage");
  const parsed = z
    .object({
      id: z.string().optional(),
      name: z.string().trim().min(2).max(60),
      tagline: z.string().trim().max(120).optional(),
      description: z.string().trim().max(500).optional(),
      theme: z.enum(["mint", "dark", "grape", "sun"]),
      position: z.preprocess((v) => Number(v || 0), z.number().int()),
    })
    .safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: "Vérifie les champs de la gamme." };
  const d = parsed.data;
  const data = { name: d.name, tagline: d.tagline || null, description: d.description || null, theme: d.theme, position: d.position, isActive: form.get("isActive") === "on" };
  if (d.id) await db.category.update({ where: { id: d.id }, data });
  else {
    const slug = slugify(d.name);
    if (await db.category.findUnique({ where: { slug } })) return { error: "Cette gamme existe déjà." };
    await db.category.create({ data: { ...data, slug } });
  }
  await audit(user.id, "category.save", "category", d.id, { name: d.name });
  revalidatePath("/", "layout");
  return { ok: true, message: "Gamme enregistrée." };
}

// ───────────── Zones de livraison ─────────────

export async function saveZoneAction(_prev: FormState, form: FormData): Promise<FormState> {
  const user = await requirePermission("zones.manage");
  const parsed = z
    .object({
      id: z.string().optional(),
      name: z.string().trim().min(2).max(60),
      city: z.string().trim().min(2).max(60),
      fee: z.preprocess((v) => Number(v), z.number().int().min(0).max(100_000)),
      minOrder: z.preprocess((v) => Number(v || 0), z.number().int().min(0).max(1_000_000)),
      position: z.preprocess((v) => Number(v || 0), z.number().int()),
    })
    .safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: "Vérifie les champs de la zone (montants en FCFA)." };
  const { id, ...d } = parsed.data;
  const data = { ...d, isActive: form.get("isActive") === "on" };
  const zone = id ? await db.deliveryZone.update({ where: { id }, data }) : await db.deliveryZone.create({ data });
  await audit(user.id, "zone.save", "zone", zone.id, data);
  revalidatePath("/", "layout");
  return { ok: true, message: "Zone enregistrée." };
}

// ───────────── Promotions ─────────────

export async function savePromoAction(_prev: FormState, form: FormData): Promise<FormState> {
  const user = await requirePermission("promos.manage");
  const date = z.preprocess((v) => (v ? new Date(String(v)) : null), z.date().nullable());
  const parsed = z
    .object({
      id: z.string().optional(),
      code: z.string().trim().toUpperCase().regex(/^[A-Z0-9_-]{3,30}$/, "Code : 3 à 30 lettres/chiffres"),
      type: z.enum(["PERCENT", "FIXED"]),
      value: z.preprocess((v) => Number(v), z.number().int().min(1)),
      minOrder: z.preprocess((v) => Number(v || 0), z.number().int().min(0)),
      maxUses: z.preprocess((v) => (v === "" ? null : Number(v)), z.number().int().min(1).nullable()),
      startsAt: date,
      endsAt: date,
      categoryId: z.string().optional(),
    })
    .safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Vérifie le code promo." };
  const { id, categoryId, ...d } = parsed.data;
  if (d.type === "PERCENT" && d.value > 100) return { error: "Un pourcentage ne peut pas dépasser 100." };
  const data = { ...d, categoryId: categoryId || null, firstOrderOnly: form.get("firstOrderOnly") === "on", isActive: form.get("isActive") === "on" };
  const clash = await db.promoCode.findFirst({ where: { code: d.code, NOT: id ? { id } : undefined } });
  if (clash) return { error: "Ce code existe déjà." };
  const promo = id ? await db.promoCode.update({ where: { id }, data }) : await db.promoCode.create({ data });
  await audit(user.id, "promo.save", "promo", promo.id, { code: d.code });
  revalidatePath("/admin/promotions");
  return { ok: true, message: "Code enregistré." };
}

// ───────────── Utilisateurs ─────────────

const ROLES = ["SUPER_ADMIN", "ADMIN", "KITCHEN_MANAGER", "KITCHEN_STAFF", "ORDER_MANAGER", "COURIER", "CUSTOMER"] as const;

export async function createStaffAction(_prev: FormState, form: FormData): Promise<FormState> {
  const user = await requirePermission("users.manage");
  const parsed = z
    .object({ name: z.string().trim().min(2).max(80), phone: z.string(), role: z.enum(ROLES), password: z.string().min(10, "Mot de passe : 10 caractères minimum") })
    .safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Formulaire invalide." };
  const phone = normalizePhone(parsed.data.phone);
  if (!phone) return { error: "Numéro invalide." };
  if (await db.user.findUnique({ where: { phone } })) return { error: "Ce numéro a déjà un compte : change plutôt son rôle dans la liste." };
  const created = await db.user.create({
    data: { name: parsed.data.name, phone, role: parsed.data.role as Role, passwordHash: await hashPassword(parsed.data.password) },
  });
  await audit(user.id, "user.create", "user", created.id, { role: parsed.data.role });
  revalidatePath("/admin/utilisateurs");
  return { ok: true, message: "Compte créé. Communique le mot de passe de vive voix." };
}

export async function updateUserAction(form: FormData) {
  const actor = await requirePermission("users.manage");
  const id = z.string().parse(form.get("id"));
  const role = z.enum(ROLES).parse(form.get("role"));
  const isActive = form.get("isActive") === "on";
  if (id === actor.id && (role !== "SUPER_ADMIN" || !isActive)) {
    redirect(`/admin/utilisateurs?erreur=${encodeURIComponent("Tu ne peux pas retirer tes propres droits.")}`);
  }
  await db.user.update({ where: { id }, data: { role, isActive } });
  if (!isActive) await db.session.deleteMany({ where: { userId: id } });
  await audit(actor.id, "user.update", "user", id, { role, isActive });
  revalidatePath("/admin/utilisateurs");
}

export async function resetPasswordAction(_prev: FormState, form: FormData): Promise<FormState> {
  const actor = await requirePermission("users.manage");
  const id = z.string().parse(form.get("id"));
  const password = String(form.get("password") ?? "");
  if (password.length < 10) return { error: "10 caractères minimum." };
  await db.user.update({ where: { id }, data: { passwordHash: await hashPassword(password) } });
  await db.session.deleteMany({ where: { userId: id } });
  await audit(actor.id, "user.reset_password", "user", id);
  return { ok: true, message: "Mot de passe provisoire enregistré." };
}

// ───────────── Réglages ─────────────

export async function saveSettingsAction(_prev: FormState, form: FormData): Promise<FormState> {
  const user = await requirePermission("settings.manage");
  const values: Partial<Record<SettingKey, string>> = {};
  for (const key of Object.keys(SETTING_DEFAULTS) as SettingKey[]) {
    if ((BOOLEAN_SETTINGS as readonly string[]).includes(key)) values[key] = form.get(key) === "on" ? "true" : "false";
    else if ((INTEGER_SETTINGS as readonly string[]).includes(key)) {
      const raw = String(form.get(key) ?? "").trim();
      if (!/^\d{1,6}$/.test(raw)) return { error: "Les valeurs de fidélité et de l'assistant doivent être des nombres entiers positifs." };
      values[key] = String(Number(raw));
    } else values[key] = String(form.get(key) ?? "").trim().slice(0, key === "assistantNotes" ? 3000 : 300);
  }
  if (Number(values.loyaltyMaxPercent) > 100) return { error: "La part maximale payable en points ne peut pas dépasser 100 %." };
  const wa = values.whatsappNumber?.replace(/\D/g, "") ?? "";
  if (wa && !/^\d{8,15}$/.test(wa)) return { error: "Numéro WhatsApp : chiffres uniquement, avec l'indicatif (ex. 22901XXXXXXXX)." };
  values.whatsappNumber = wa;
  for (const k of ["instagramUrl", "tiktokUrl", "facebookUrl"] as const) {
    if (values[k] && !/^https:\/\//.test(values[k]!)) return { error: "Les liens des réseaux doivent commencer par https://" };
  }
  await db.$transaction(Object.entries(values).map(([key, value]) => db.setting.upsert({ where: { key }, create: { key, value: value! }, update: { value: value! } })));
  await audit(user.id, "settings.update", "settings", undefined, values);
  revalidatePath("/", "layout");
  return { ok: true, message: "Réglages enregistrés." };
}

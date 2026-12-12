"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";

export async function toggleFavoriteAction(productId: string): Promise<{ ok: true; favorite: boolean } | { ok: false; login: true }> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, login: true };
  const id = z.string().min(1).max(40).parse(productId);
  const existing = await db.favorite.findUnique({ where: { userId_productId: { userId: user.id, productId: id } } });
  if (existing) {
    await db.favorite.delete({ where: { userId_productId: { userId: user.id, productId: id } } });
    return { ok: true, favorite: false };
  }
  const product = await db.product.findFirst({ where: { id, isArchived: false }, select: { id: true } });
  if (!product) return { ok: true, favorite: false };
  const count = await db.favorite.count({ where: { userId: user.id } });
  if (count >= 100) return { ok: true, favorite: false };
  await db.favorite.create({ data: { userId: user.id, productId: id } });
  return { ok: true, favorite: true };
}

const addressSchema = z.object({
  label: z.string().trim().min(1, "Donne un nom à l'adresse.").max(40),
  details: z.string().trim().min(4, "Indique l'adresse.").max(200),
  landmark: z.string().trim().max(200).optional(),
  zoneId: z.string().max(40).optional(),
});

export type AddressState = { error?: string; ok?: boolean };

export async function saveAddressAction(_: AddressState, form: FormData): Promise<AddressState> {
  const user = await getCurrentUser();
  if (!user) return { error: "Connecte-toi d'abord." };
  const parsed = addressSchema.safeParse({
    label: form.get("label"),
    details: form.get("details"),
    landmark: form.get("landmark") || undefined,
    zoneId: form.get("zoneId") || undefined,
  });
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  if ((await db.address.count({ where: { userId: user.id } })) >= 10) return { error: "10 adresses maximum." };
  const zone = parsed.data.zoneId ? await db.deliveryZone.findFirst({ where: { id: parsed.data.zoneId, isActive: true } }) : null;
  await db.address.create({
    data: {
      userId: user.id,
      label: parsed.data.label,
      details: parsed.data.details,
      landmark: parsed.data.landmark ?? null,
      district: zone?.name ?? "",
      city: zone?.city ?? "",
      zoneId: zone?.id ?? null,
    },
  });
  revalidatePath("/compte");
  return { ok: true };
}

export async function deleteAddressAction(form: FormData) {
  const user = await getCurrentUser();
  if (!user) return;
  const id = String(form.get("id") ?? "");
  await db.address.deleteMany({ where: { id, userId: user.id } }); // seulement ses propres adresses
  revalidatePath("/compte");
}

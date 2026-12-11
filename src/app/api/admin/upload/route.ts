import { randomBytes } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { can } from "@/lib/permissions";
import { supabaseStorage, uploadDir, uploadToSupabase } from "@/lib/uploads";

const MAX = 5 * 1024 * 1024;

/** Envoi d'une photo produit (admin uniquement). Vérifie le type réel du fichier, pas son nom. */
export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user || !can(user.role, "catalog.manage")) return NextResponse.json({ error: "Non autorisé" }, { status: 403 });
  const origin = req.headers.get("origin");
  if (origin && new URL(origin).host !== req.headers.get("host")) return NextResponse.json({ error: "Origine refusée" }, { status: 403 });

  const form = await req.formData();
  const file = form.get("file");
  if (!(file instanceof File)) return NextResponse.json({ error: "Aucun fichier" }, { status: 400 });
  if (file.size > MAX) return NextResponse.json({ error: "Image trop lourde (5 Mo maximum)" }, { status: 413 });
  const buf = Buffer.from(await file.arrayBuffer());
  const ext = sniff(buf);
  if (!ext) return NextResponse.json({ error: "Formats acceptés : JPG, PNG, WebP" }, { status: 415 });

  const name = `${Date.now().toString(36)}-${randomBytes(6).toString("hex")}.${ext}`;
  if (supabaseStorage()) {
    try {
      const type = { jpg: "image/jpeg", png: "image/png", webp: "image/webp" }[ext];
      return NextResponse.json({ url: await uploadToSupabase(name, buf, type) });
    } catch (e) {
      console.error(e);
      return NextResponse.json({ error: "L'envoi de la photo a échoué. Réessaie." }, { status: 502 });
    }
  }
  await mkdir(uploadDir(), { recursive: true });
  await writeFile(path.join(uploadDir(), name), buf);
  return NextResponse.json({ url: `/media/${name}` });
}

function sniff(b: Buffer): "jpg" | "png" | "webp" | null {
  if (b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "jpg";
  if (b.length > 8 && b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "png";
  if (b.length > 12 && b.toString("ascii", 0, 4) === "RIFF" && b.toString("ascii", 8, 12) === "WEBP") return "webp";
  return null;
}

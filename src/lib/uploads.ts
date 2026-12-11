import path from "node:path";

/** Dossier des photos envoyées depuis l'admin quand aucun stockage en ligne n'est configuré (servi par /media). */
export function uploadDir() {
  return path.resolve(/*turbopackIgnore: true*/ process.env.UPLOAD_DIR ?? "./uploads");
}

/** Stockage Supabase (obligatoire sur un hébergeur sans disque permanent, comme Vercel). */
export function supabaseStorage() {
  const url = process.env.SUPABASE_URL?.replace(/\/+$/, "");
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  return { url, key, bucket: process.env.SUPABASE_BUCKET || "produits" };
}

/** Une adresse d'image acceptée pour un produit : vide, /media/…, /images/… ou le stockage Supabase configuré. */
export function isAllowedImageUrl(value: string) {
  if (value === "" || /^\/(media|images)\/[A-Za-z0-9._-]+$/.test(value)) return true;
  const s = supabaseStorage();
  if (!s) return false;
  const prefix = `${s.url}/storage/v1/object/public/${s.bucket}/`;
  return value.startsWith(prefix) && /^[A-Za-z0-9._-]+$/.test(value.slice(prefix.length));
}

/** Envoie un fichier dans le bucket public ; le crée au premier envoi s'il n'existe pas. Renvoie l'adresse publique. */
export async function uploadToSupabase(name: string, body: Buffer, contentType: string) {
  const s = supabaseStorage();
  if (!s) throw new Error("Stockage Supabase non configuré");
  const headers = { Authorization: `Bearer ${s.key}`, apikey: s.key };
  const send = () =>
    fetch(`${s.url}/storage/v1/object/${s.bucket}/${name}`, {
      method: "POST",
      headers: { ...headers, "Content-Type": contentType, "x-upsert": "false", "Cache-Control": "31536000" },
      body: new Uint8Array(body),
    });
  let res = await send();
  if (!res.ok && /bucket not found/i.test(await res.clone().text())) {
    await fetch(`${s.url}/storage/v1/bucket`, {
      method: "POST",
      headers: { ...headers, "Content-Type": "application/json" },
      body: JSON.stringify({ id: s.bucket, name: s.bucket, public: true, file_size_limit: 5 * 1024 * 1024, allowed_mime_types: ["image/jpeg", "image/png", "image/webp"] }),
    });
    res = await send();
  }
  if (!res.ok) throw new Error(`Envoi refusé par le stockage (${res.status})`);
  return `${s.url}/storage/v1/object/public/${s.bucket}/${name}`;
}

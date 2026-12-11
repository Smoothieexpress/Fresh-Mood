import path from "node:path";

/** Dossier des photos envoyées depuis l'admin (hors du dossier public, servi par /media). */
export function uploadDir() {
  return path.resolve(/*turbopackIgnore: true*/ process.env.UPLOAD_DIR ?? "./uploads");
}

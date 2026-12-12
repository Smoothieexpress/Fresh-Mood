import "server-only";

/**
 * KKiaPay — vérification côté serveur (endpoint du SDK officiel @kkiapay-org/nodejs-sdk :
 * POST /api/v1/transactions/status avec les en-têtes x-api-key / x-private-key / x-secret-key).
 * Le navigateur ne fait qu'ouvrir la fenêtre de paiement : seul ce contrôle marque un paiement réussi.
 */
export type KkiapayConfig = { publicKey: string; privateKey: string; secretKey: string; sandbox: boolean };

export function kkiapayConfig(): KkiapayConfig | null {
  // trim() : une espace ou un retour à la ligne collé avec la clé la rend invalide chez KKiaPay.
  const publicKey = process.env.KKIAPAY_PUBLIC_KEY?.trim();
  const privateKey = process.env.KKIAPAY_PRIVATE_KEY?.trim();
  const secretKey = process.env.KKIAPAY_SECRET_KEY?.trim();
  if (!publicKey || !privateKey || !secretKey) return null;
  return { publicKey, privateKey, secretKey, sandbox: process.env.KKIAPAY_SANDBOX !== "false" };
}

function apiBase(sandbox: boolean) {
  // KKIAPAY_API_BASE : uniquement pour les tests automatisés (fausse API locale).
  return process.env.KKIAPAY_API_BASE || (sandbox ? "https://api-sandbox.kkiapay.me" : "https://api.kkiapay.me");
}

export type VerifyResult =
  | { ok: true; amount: number; raw: Record<string, unknown> }
  | { ok: false; reason: string; raw?: Record<string, unknown> };

/** Vérifie une transaction : statut SUCCESS et montant exact attendu. */
export async function verifyKkiapayTransaction(transactionId: string, expectedAmount: number, expectedRef?: string): Promise<VerifyResult> {
  const cfg = kkiapayConfig();
  if (!cfg) return { ok: false, reason: "KKiaPay n'est pas configuré." };
  let raw: Record<string, unknown>;
  try {
    const res = await fetch(`${apiBase(cfg.sandbox)}/api/v1/transactions/status`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-api-key": cfg.publicKey, "x-private-key": cfg.privateKey, "x-secret-key": cfg.secretKey },
      body: JSON.stringify({ transactionId }),
      signal: AbortSignal.timeout(15_000),
      cache: "no-store",
    });
    raw = (await res.json().catch(() => ({}))) as Record<string, unknown>;
    if (!res.ok) return { ok: false, reason: `Transaction introuvable chez KKiaPay (HTTP ${res.status}).`, raw };
  } catch {
    return { ok: false, reason: "KKiaPay ne répond pas. Réessaie dans un instant." };
  }
  const status = String(raw.status ?? "");
  if (status !== "SUCCESS") return { ok: false, reason: `Paiement non réussi chez KKiaPay (statut : ${status || "inconnu"}).`, raw };
  const amount = Number(raw.amount);
  if (!Number.isFinite(amount) || Math.round(amount) !== expectedAmount) {
    return { ok: false, reason: `Montant payé (${raw.amount}) différent du montant dû (${expectedAmount}).`, raw };
  }
  // Si KKiaPay renvoie la donnée transmise à la fenêtre (référence interne), elle doit correspondre.
  const state = raw.state ?? raw.data;
  if (expectedRef && typeof state === "string" && state && !state.includes(expectedRef)) {
    return { ok: false, reason: "Cette transaction concerne un autre paiement.", raw };
  }
  return { ok: true, amount, raw };
}

export type KeyCheck = { mode: "test" | "réel"; httpStatus: number | null; accepted: boolean; detail: string };

/**
 * Diagnostic pour l'admin : interroge KKiaPay (test ET réel) avec une transaction inexistante.
 * Clés acceptées → KKiaPay répond « transaction introuvable » ; clés refusées → 401/403.
 * Ne renvoie jamais la valeur des clés privée et secrète.
 */
export async function diagnoseKkiapayKeys(): Promise<{ configured: boolean; publicKeyHint: string; sameKeys: boolean; checks: KeyCheck[] }> {
  const cfg = kkiapayConfig();
  if (!cfg) return { configured: false, publicKeyHint: "", sameKeys: false, checks: [] };
  const pk = cfg.publicKey;
  const publicKeyHint = pk.length > 10 ? `${pk.slice(0, 4)}…${pk.slice(-4)} (${pk.length} caractères)` : `(${pk.length} caractères)`;
  const sameKeys = pk === cfg.privateKey || pk === cfg.secretKey || cfg.privateKey === cfg.secretKey;
  const checks: KeyCheck[] = [];
  for (const sandbox of [true, false]) {
    const mode = sandbox ? "test" : "réel";
    try {
      const res = await fetch(`${apiBase(sandbox)}/api/v1/transactions/status`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-api-key": cfg.publicKey, "x-private-key": cfg.privateKey, "x-secret-key": cfg.secretKey },
        body: JSON.stringify({ transactionId: "fm-diagnostic-0000" }),
        signal: AbortSignal.timeout(15_000),
        cache: "no-store",
      });
      const text = (await res.text().catch(() => "")).replace(/\s+/g, " ").slice(0, 200);
      const accepted = res.status !== 401 && res.status !== 403;
      checks.push({ mode, httpStatus: res.status, accepted, detail: text || "(réponse vide)" });
    } catch (e) {
      checks.push({ mode, httpStatus: null, accepted: false, detail: `KKiaPay injoignable (${e instanceof Error ? e.name : "erreur"})` });
    }
  }
  return { configured: true, publicKeyHint, sameKeys, checks };
}

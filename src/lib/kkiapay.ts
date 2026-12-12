import "server-only";

/**
 * KKiaPay — vérification côté serveur (endpoint du SDK officiel @kkiapay-org/nodejs-sdk :
 * POST /api/v1/transactions/status avec les en-têtes x-api-key / x-private-key / x-secret-key).
 * Le navigateur ne fait qu'ouvrir la fenêtre de paiement : seul ce contrôle marque un paiement réussi.
 */
export type KkiapayConfig = { publicKey: string; privateKey: string; secretKey: string; sandbox: boolean };

export function kkiapayConfig(): KkiapayConfig | null {
  const publicKey = process.env.KKIAPAY_PUBLIC_KEY;
  const privateKey = process.env.KKIAPAY_PRIVATE_KEY;
  const secretKey = process.env.KKIAPAY_SECRET_KEY;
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

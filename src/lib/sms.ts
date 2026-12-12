import "server-only";

/**
 * Envoi de SMS, branchable sans changer le code :
 *  - SMS_PROVIDER=twilio  : TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_FROM (numéro ou nom d'expéditeur)
 *  - SMS_PROVIDER=webhook : SMS_WEBHOOK_URL (+ SMS_WEBHOOK_TOKEN facultatif) — POST JSON { to, message }
 *    pour brancher un fournisseur local ou un outil d'automatisation.
 *  - sinon : aucun envoi, le message est seulement journalisé (statut « non envoyé » dans l'admin).
 * Les identifiants restent dans les variables d'environnement, jamais dans le code.
 */
export type SmsResult = { status: "SENT" | "FAILED" | "SKIPPED"; provider: string; providerRef?: string; error?: string };

export function smsProvider(): "twilio" | "webhook" | "none" {
  const p = process.env.SMS_PROVIDER;
  if (p === "twilio" && process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN && process.env.TWILIO_FROM) return "twilio";
  if (p === "webhook" && process.env.SMS_WEBHOOK_URL) return "webhook";
  return "none";
}

export async function sendSms(to: string, message: string): Promise<SmsResult> {
  const provider = smsProvider();
  try {
    if (provider === "twilio") {
      const sid = process.env.TWILIO_ACCOUNT_SID!;
      const auth = Buffer.from(`${sid}:${process.env.TWILIO_AUTH_TOKEN}`).toString("base64");
      const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(sid)}/Messages.json`, {
        method: "POST",
        headers: { Authorization: `Basic ${auth}`, "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({ To: to, From: process.env.TWILIO_FROM!, Body: message }),
        signal: AbortSignal.timeout(8000),
      });
      const data = (await res.json().catch(() => ({}))) as { sid?: string; message?: string };
      return res.ok ? { status: "SENT", provider, providerRef: data.sid } : { status: "FAILED", provider, error: data.message ?? `HTTP ${res.status}` };
    }
    if (provider === "webhook") {
      const res = await fetch(process.env.SMS_WEBHOOK_URL!, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(process.env.SMS_WEBHOOK_TOKEN ? { Authorization: `Bearer ${process.env.SMS_WEBHOOK_TOKEN}` } : {}),
        },
        body: JSON.stringify({ to, message }),
        signal: AbortSignal.timeout(8000),
      });
      return res.ok ? { status: "SENT", provider } : { status: "FAILED", provider, error: `HTTP ${res.status}` };
    }
    return { status: "SKIPPED", provider: "none" };
  } catch (e) {
    return { status: "FAILED", provider, error: e instanceof Error ? e.message.slice(0, 200) : "Erreur d'envoi" };
  }
}

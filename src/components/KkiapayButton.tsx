"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

type Props = {
  token: string;
  amount: number;
  publicKey: string;
  sandbox: boolean;
  reference: string;
  phone: string;
  name: string;
  method: "momo" | "card";
  autoOpen?: boolean;
};

/** Ouvre la fenêtre officielle KKiaPay ; le résultat est ensuite vérifié par notre serveur. */
export function KkiapayButton(p: Props) {
  const router = useRouter();
  const [state, setState] = useState<"idle" | "open" | "checking" | "error">("idle");
  const [message, setMessage] = useState("");
  const opened = useRef(false);

  async function open() {
    setMessage("");
    setState("open");
    const k = await import("kkiapay");
    k.addSuccessListener(async ({ transactionId }) => {
      setState("checking");
      k.closeKkiapayWidget();
      const r = await fetch("/api/paiement/kkiapay", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token: p.token, transactionId }) })
        .then((x) => x.json()).catch(() => ({ ok: false, error: "Connexion perdue. Recharge la page." }));
      if (r.ok) router.refresh();
      else { setState("error"); setMessage(`${r.error} Si ton compte a été débité, envoie-nous la référence ${transactionId} sur WhatsApp.`); }
    });
    k.addFailedListener(() => { setState("error"); setMessage("Le paiement n'a pas abouti. Tu peux réessayer."); });
    k.addKkiapayCloseListener(() => setState((s) => (s === "open" ? "idle" : s)));
    k.openKkiapayWidget({
      amount: p.amount,
      key: p.publicKey,
      sandbox: p.sandbox,
      phone: p.phone.replace(/^\+229/, ""),
      name: p.name,
      data: p.reference,
      paymentMethods: [p.method] as never,
    });
  }

  useEffect(() => {
    if (p.autoOpen && !opened.current) { opened.current = true; void open(); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="flex flex-col gap-2">
      <button type="button" onClick={open} disabled={state === "checking" || state === "open"} className="h-14 rounded-2xl bg-mint-700 text-lg font-bold text-white disabled:opacity-60">
        {state === "checking" ? "Vérification du paiement…" : state === "open" ? "Fenêtre de paiement ouverte…" : `Payer maintenant`}
      </button>
      {p.sandbox && <p className="text-xs text-muted">Mode test KKiaPay (bac à sable) : aucun argent réel n&apos;est débité.</p>}
      {message && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm font-semibold text-red-800">{message}</p>}
    </div>
  );
}

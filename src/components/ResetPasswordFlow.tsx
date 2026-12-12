"use client";

import Link from "next/link";
import { useActionState } from "react";
import { requestResetCodeAction, resetPasswordAction, type ResetState } from "@/actions/password-reset";

const input = "h-12 rounded-xl border border-mint-200 px-4 text-base";

export function ResetPasswordFlow() {
  const [askState, ask, asking] = useActionState<ResetState, FormData>(requestResetCodeAction, { step: "phone" });
  const [resetState, reset, resetting] = useActionState<ResetState, FormData>(resetPasswordAction, { step: "code" });

  if (resetState.step === "done") {
    return (
      <div className="rounded-3xl bg-mint-50 p-6">
        <p className="text-lg font-bold">Mot de passe changé ✓</p>
        <p className="mt-1 text-muted">Tu es connecté. Les autres appareils ont été déconnectés.</p>
        <Link href="/compte" className="mt-4 inline-block rounded-xl bg-mint-700 px-5 py-3 font-bold text-white">Aller à mon compte</Link>
      </div>
    );
  }

  if (askState.step === "code") {
    return (
      <form action={reset} className="flex flex-col gap-4">
        <p role="status" className="rounded-2xl bg-mint-50 p-4 text-sm">{askState.info}</p>
        <input type="hidden" name="phone" value={askState.phone} />
        <label className="flex flex-col gap-1.5"><span className="font-semibold">Code reçu par SMS</span><input name="code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} required className={`${input} tracking-[0.4em]`} /></label>
        <label className="flex flex-col gap-1.5"><span className="font-semibold">Nouveau mot de passe (10 caractères minimum)</span><input name="password" type="password" autoComplete="new-password" minLength={10} required className={input} /></label>
        <label className="flex flex-col gap-1.5"><span className="font-semibold">Confirmer</span><input name="confirm" type="password" autoComplete="new-password" minLength={10} required className={input} /></label>
        {resetState.error && <p role="alert" className="font-semibold text-red-800">{resetState.error}</p>}
        <button disabled={resetting} className="h-12 rounded-xl bg-mint-700 font-bold text-white hover:bg-mint-800 disabled:opacity-60">{resetting ? "Vérification…" : "Changer mon mot de passe"}</button>
      </form>
    );
  }

  return (
    <form action={ask} className="flex flex-col gap-4">
      <label className="flex flex-col gap-1.5"><span className="font-semibold">Numéro de téléphone du compte</span><input name="phone" type="tel" autoComplete="tel" placeholder="01 97 00 00 00" required className={input} /></label>
      {askState.error && <p role="alert" className="rounded-2xl bg-sun-100 p-4 text-sm font-semibold">{askState.error}</p>}
      <button disabled={asking} className="h-12 rounded-xl bg-mint-700 font-bold text-white hover:bg-mint-800 disabled:opacity-60">{asking ? "Envoi…" : "Recevoir un code par SMS"}</button>
    </form>
  );
}

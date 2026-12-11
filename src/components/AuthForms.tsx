"use client";

import Link from "next/link";
import { useActionState } from "react";
import { changePasswordAction, loginAction, registerAction, type AuthState } from "@/actions/auth";

const input = "h-12 rounded-xl border border-mint-200 px-4 text-base";

export function LoginForm({ next }: { next?: string }) {
  const [state, action, pending] = useActionState<AuthState, FormData>(loginAction, {});
  return (
    <form action={action} className="flex flex-col gap-4">
      <input type="hidden" name="suite" value={next ?? ""} />
      <label className="flex flex-col gap-1.5"><span className="font-semibold">Téléphone</span><input name="phone" type="tel" autoComplete="tel" required placeholder="01 97 00 00 00" defaultValue={state.values?.phone} className={input} /></label>
      <label className="flex flex-col gap-1.5"><span className="font-semibold">Mot de passe</span><input name="password" type="password" autoComplete="current-password" required className={input} /></label>
      {state.error && <p role="alert" className="font-semibold text-red-800">{state.error}</p>}
      <button disabled={pending} className="h-13 rounded-2xl bg-mint-700 py-3.5 text-[17px] font-bold text-white hover:bg-mint-800 disabled:opacity-60">{pending ? "Connexion…" : "Se connecter"}</button>
      <div className="flex justify-between text-sm font-semibold">
        <Link href="/mot-de-passe-oublie" className="text-mint-800 hover:underline">Mot de passe oublié ?</Link>
        <Link href={`/inscription${next ? `?suite=${encodeURIComponent(next)}` : ""}`} className="text-mint-800 hover:underline">Créer un compte</Link>
      </div>
    </form>
  );
}

export function RegisterForm({ next }: { next?: string }) {
  const [state, action, pending] = useActionState<AuthState, FormData>(registerAction, {});
  return (
    <form action={action} className="flex flex-col gap-4">
      <input type="hidden" name="suite" value={next ?? ""} />
      <label className="flex flex-col gap-1.5"><span className="font-semibold">Nom</span><input name="name" autoComplete="name" required defaultValue={state.values?.name} className={input} /></label>
      <label className="flex flex-col gap-1.5"><span className="font-semibold">Téléphone</span><input name="phone" type="tel" autoComplete="tel" required placeholder="01 97 00 00 00" defaultValue={state.values?.phone} className={input} /></label>
      <label className="flex flex-col gap-1.5"><span className="font-semibold">Email <span className="font-normal text-muted">(facultatif)</span></span><input name="email" type="email" autoComplete="email" defaultValue={state.values?.email} className={input} /></label>
      <label className="flex flex-col gap-1.5"><span className="font-semibold">Mot de passe</span><input name="password" type="password" autoComplete="new-password" minLength={8} required className={input} /><span className="text-xs text-muted">8 caractères minimum.</span></label>
      <label className="flex items-start gap-2 text-sm text-muted"><input type="checkbox" name="marketing" className="mt-1 h-4 w-4 accent-mint-700" />J&apos;accepte de recevoir les offres Fresh Mood (facultatif).</label>
      {state.error && <p role="alert" className="font-semibold text-red-800">{state.error}</p>}
      <button disabled={pending} className="rounded-2xl bg-mint-700 py-3.5 text-[17px] font-bold text-white hover:bg-mint-800 disabled:opacity-60">{pending ? "Création…" : "Créer mon compte"}</button>
      <p className="text-xs text-muted">En créant un compte, tu acceptes nos <Link href="/conditions-generales" className="underline">conditions</Link> et notre <Link href="/confidentialite" className="underline">politique de confidentialité</Link>.</p>
    </form>
  );
}

export function ChangePasswordForm() {
  const [state, action, pending] = useActionState<AuthState, FormData>(changePasswordAction, {});
  return (
    <form action={action} className="flex flex-col gap-3">
      <label className="flex flex-col gap-1.5"><span className="font-semibold">Mot de passe actuel</span><input name="current" type="password" autoComplete="current-password" required className={input} /></label>
      <label className="flex flex-col gap-1.5"><span className="font-semibold">Nouveau mot de passe (10 caractères minimum)</span><input name="next" type="password" autoComplete="new-password" minLength={10} required className={input} /></label>
      <label className="flex flex-col gap-1.5"><span className="font-semibold">Confirmer le nouveau mot de passe</span><input name="confirm" type="password" autoComplete="new-password" minLength={10} required className={input} /></label>
      {state.error && <p role="alert" className="font-semibold text-red-800">{state.error}</p>}
      {state.success && <p role="status" className="font-semibold text-mint-800">{state.success}</p>}
      <button disabled={pending} className="h-12 w-fit rounded-xl bg-ink px-5 font-bold text-white hover:bg-mint-900 disabled:opacity-60">{pending ? "Enregistrement…" : "Changer le mot de passe"}</button>
    </form>
  );
}

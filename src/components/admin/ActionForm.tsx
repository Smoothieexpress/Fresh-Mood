"use client";

import { startTransition, useActionState } from "react";
import type { FormState } from "@/actions/admin";

/** Formulaire relié à une action serveur, avec message de succès ou d'erreur. */
export function ActionForm({
  action,
  children,
  submit = "Enregistrer",
  className = "",
  resetOnSuccess = false,
}: {
  action: (prev: FormState, form: FormData) => Promise<FormState>;
  children: React.ReactNode;
  submit?: string;
  className?: string;
  resetOnSuccess?: boolean;
}) {
  const [state, formAction, pending] = useActionState<FormState, FormData>(action, {});
  return (
    <form
      onSubmit={(e) => {
        // Pas de réinitialisation automatique : les saisies restent affichées en cas d'erreur.
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        startTransition(() => formAction(fd));
      }}
      className={`flex flex-col gap-3 ${className}`} key={resetOnSuccess && state.ok ? String(Date.now()) : undefined}>
      {children}
      <div className="flex flex-wrap items-center gap-3">
        <button disabled={pending} className="rounded-xl bg-mint-700 px-4 py-2.5 font-bold text-white hover:bg-mint-800 disabled:opacity-60">{pending ? "…" : submit}</button>
        {state.error && <p role="alert" className="text-sm font-semibold text-red-800">{state.error}</p>}
        {state.ok && state.message && <p role="status" className="text-sm font-semibold text-mint-800">{state.message}</p>}
      </div>
    </form>
  );
}

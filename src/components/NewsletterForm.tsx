"use client";

import { useActionState } from "react";
import { subscribeNewsletter, type NewsletterState } from "@/actions/newsletter";

export function NewsletterForm() {
  const [state, action, pending] = useActionState<NewsletterState, FormData>(subscribeNewsletter, {});
  if (state.ok) return <p className="mt-5 rounded-2xl bg-mint-100 p-4 font-semibold text-mint-900">Merci ! Tu es bien inscrit·e.</p>;
  return (
    <form action={action} className="mt-5 flex flex-col gap-3">
      <label htmlFor="nl-contact" className="text-sm font-semibold">Email ou numéro WhatsApp</label>
      <div className="flex gap-2">
        <input id="nl-contact" name="contact" required placeholder="+229 01 …" className="h-12 min-w-0 flex-1 rounded-xl border border-mint-200 bg-white px-4 text-base" />
        <button disabled={pending} className="h-12 rounded-xl bg-grape-500 px-5 font-bold text-white hover:bg-grape-700 disabled:opacity-60">
          {pending ? "…" : "S'inscrire"}
        </button>
      </div>
      <label className="flex items-start gap-2 text-sm text-muted">
        <input type="checkbox" name="consent" required className="mt-1 h-4 w-4 accent-mint-700" />
        J&apos;accepte de recevoir les offres et nouveautés de Fresh Mood.
      </label>
      {state.error && <p role="alert" className="text-sm font-semibold text-red-800">{state.error}</p>}
    </form>
  );
}

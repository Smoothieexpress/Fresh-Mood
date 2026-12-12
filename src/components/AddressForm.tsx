"use client";

import { useActionState, useEffect, useRef } from "react";
import { saveAddressAction, type AddressState } from "@/actions/account";

const input = "h-11 rounded-xl border border-mint-200 bg-white px-3 text-base";

export function AddressForm({ zones }: { zones: { id: string; name: string }[] }) {
  const [state, action, pending] = useActionState<AddressState, FormData>(saveAddressAction, {});
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => { if (state.ok) ref.current?.reset(); }, [state]);
  return (
    <form ref={ref} action={action} className="grid gap-3 sm:grid-cols-2">
      <label className="flex flex-col gap-1"><span className="text-sm font-semibold">Nom</span><input name="label" required maxLength={40} placeholder="Maison, Bureau…" className={input} /></label>
      <label className="flex flex-col gap-1"><span className="text-sm font-semibold">Zone</span>
        <select name="zoneId" className={input}><option value="">—</option>{zones.map((z) => <option key={z.id} value={z.id}>{z.name}</option>)}</select>
      </label>
      <label className="flex flex-col gap-1 sm:col-span-2"><span className="text-sm font-semibold">Adresse</span><input name="details" required maxLength={200} placeholder="Quartier, rue, maison…" className={input} /></label>
      <label className="flex flex-col gap-1 sm:col-span-2"><span className="text-sm font-semibold">Point de repère</span><input name="landmark" maxLength={200} placeholder="Ex. : face à la pharmacie, portail bleu" className={input} /></label>
      {state.error && <p role="alert" className="font-semibold text-red-800 sm:col-span-2">{state.error}</p>}
      <button disabled={pending} className="h-11 w-fit rounded-xl bg-mint-700 px-5 font-bold text-white hover:bg-mint-800 disabled:opacity-60">{pending ? "…" : "Ajouter l'adresse"}</button>
    </form>
  );
}

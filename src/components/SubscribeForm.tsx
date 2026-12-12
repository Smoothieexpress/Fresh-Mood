"use client";

import { useActionState, useState } from "react";
import { subscribeAction } from "@/actions/subscriptions";

type Props = {
  planId: string;
  daysPerWeek: number;
  minDate: string;
  weekdays: { value: number; label: string }[];
  slots: { value: string; label: string }[];
  zones: { id: string; name: string }[];
  addresses: { id: string; label: string; details: string; landmark: string; zoneId: string | null }[];
  pickupEnabled: boolean;
};

const input = "h-12 w-full rounded-xl border border-mint-200 bg-white px-3";

export function SubscribeForm(p: Props) {
  const [state, action, pending] = useActionState(subscribeAction, undefined);
  const [days, setDays] = useState<number[]>(p.daysPerWeek === 5 ? [1, 2, 3, 4, 5] : []);
  const canDeliver = p.zones.length > 0;
  const [mode, setMode] = useState<"delivery" | "pickup">(canDeliver ? "delivery" : "pickup");
  const [addr, setAddr] = useState<Props["addresses"][number] | null>(null);
  const [zoneId, setZoneId] = useState("");

  const toggle = (v: number) => setDays((d) => (d.includes(v) ? d.filter((x) => x !== v) : d.length >= p.daysPerWeek ? d : [...d, v].sort()));

  return (
    <form action={action} className="mt-8 flex flex-col gap-6 rounded-3xl border border-mint-100 bg-white p-6">
      <input type="hidden" name="planId" value={p.planId} />
      <fieldset className="flex flex-col gap-2">
        <legend className="font-bold">Jours de livraison <span className="font-normal text-muted">({days.length}/{p.daysPerWeek})</span></legend>
        <div className="flex flex-wrap gap-2">
          {p.weekdays.map((w) => (
            <label key={w.value} className={`cursor-pointer rounded-xl border px-3 py-2 text-sm font-semibold ${days.includes(w.value) ? "border-mint-700 bg-mint-700 text-white" : "border-mint-200"}`}>
              <input type="checkbox" name="weekdays" value={w.value} checked={days.includes(w.value)} onChange={() => toggle(w.value)} className="sr-only" />
              {w.label}
            </label>
          ))}
        </div>
      </fieldset>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="flex flex-col gap-1 font-semibold">Date de début<input type="date" name="startDate" required min={p.minDate} defaultValue={p.minDate} className={input} /></label>
        <label className="flex flex-col gap-1 font-semibold">Créneau
          <select name="slot" className={input}>{p.slots.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}</select>
        </label>
      </div>
      <fieldset className="flex flex-col gap-3">
        <legend className="font-bold">Mode</legend>
        <div className="flex flex-wrap gap-4">
          {canDeliver && <label className="flex items-center gap-2"><input type="radio" name="mode" value="delivery" checked={mode === "delivery"} onChange={() => setMode("delivery")} /> Livraison</label>}
          {p.pickupEnabled && <label className="flex items-center gap-2"><input type="radio" name="mode" value="pickup" checked={mode === "pickup"} onChange={() => setMode("pickup")} /> Retrait sur place</label>}
        </div>
        {!canDeliver && !p.pickupEnabled && <p className="text-sm text-red-800">Aucun mode disponible pour le moment. Contacte-nous.</p>}
        {mode === "delivery" && canDeliver && (
          <div className="flex flex-col gap-3">
            {p.addresses.length > 0 && (
              <label className="flex flex-col gap-1 font-semibold">Mes adresses
                <select className={input} defaultValue="" onChange={(e) => { const a = p.addresses.find((x) => x.id === e.target.value) ?? null; setAddr(a); if (a?.zoneId) setZoneId(a.zoneId); }}>
                  <option value="">Nouvelle adresse</option>
                  {p.addresses.map((a) => <option key={a.id} value={a.id}>{a.label}</option>)}
                </select>
              </label>
            )}
            <label className="flex flex-col gap-1 font-semibold">Zone
              <select name="zoneId" required className={input} value={zoneId} onChange={(e) => setZoneId(e.target.value)}>
                <option value="" disabled>Choisis ta zone</option>
                {p.zones.map((z) => <option key={z.id} value={z.id}>{z.name}</option>)}
              </select>
            </label>
            <label className="flex flex-col gap-1 font-semibold">Adresse<input key={`a-${addr?.id}`} name="addressText" required minLength={5} maxLength={200} defaultValue={addr?.details} className={input} placeholder="Quartier, rue, maison…" /></label>
            <label className="flex flex-col gap-1 font-semibold">Point de repère<input key={`l-${addr?.id}`} name="landmark" maxLength={200} defaultValue={addr?.landmark} className={input} placeholder="ex. face à la pharmacie" /></label>
          </div>
        )}
      </fieldset>
      <label className="flex flex-col gap-1 font-semibold">Note (allergies, préférences)<textarea name="note" maxLength={300} rows={3} className="rounded-xl border border-mint-200 p-3" /></label>
      {state?.error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm font-semibold text-red-800">{state.error}</p>}
      <button disabled={pending || days.length !== p.daysPerWeek} className="h-14 rounded-2xl bg-mint-700 text-lg font-bold text-white disabled:opacity-50">
        {pending ? "Enregistrement…" : "Valider mon abonnement"}
      </button>
      <p className="text-sm text-muted">Aucun paiement n&apos;est pris en ligne pour l&apos;instant : l&apos;abonnement est enregistré « en attente de paiement » et Fresh Mood te contacte pour le régler. Il démarre dès réception.</p>
    </form>
  );
}

"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { useCart } from "./CartProvider";
import { placeOrderAction, quoteAction, type QuoteView } from "@/actions/checkout";
import { fcfa } from "@/lib/format";

type Zone = { id: string; name: string; city: string; fee: number; minOrder: number };
type Method = "MTN_MOMO" | "MOOV_MONEY" | "CARD" | "CASH_ON_DELIVERY";

const METHODS: { id: Method; label: string; hint: string }[] = [
  { id: "MTN_MOMO", label: "MTN Mobile Money", hint: "" },
  { id: "MOOV_MONEY", label: "Moov Money", hint: "" },
  { id: "CARD", label: "Carte bancaire", hint: "" },
  { id: "CASH_ON_DELIVERY", label: "À la livraison / au retrait", hint: "Espèces ou Mobile Money à la remise" },
];

export function Checkout(props: {
  zones: Zone[];
  cashOnDelivery: boolean;
  pickupEnabled: boolean;
  pickupAddress: string;
  paymentMode: "demo" | "live";
  defaults: { name: string; phone: string };
  loggedIn?: boolean;
  addresses?: { id: string; label: string; details: string; landmark: string; zoneId: string | null }[];
  loyalty?: { balance: number; minRedeem: number; pointValue: number } | null;
}) {
  const { lines, ready, clear } = useCart();
  const router = useRouter();
  const [fulfillment, setFulfillment] = useState<"DELIVERY" | "PICKUP">("DELIVERY");
  const [zoneId, setZoneId] = useState<string>(props.zones[0]?.id ?? "");
  const [promo, setPromo] = useState("");
  const [appliedPromo, setAppliedPromo] = useState<string | null>(null);
  const [method, setMethod] = useState<Method>(props.cashOnDelivery ? "CASH_ON_DELIVERY" : "MTN_MOMO");
  const [quote, setQuote] = useState<QuoteView | null>(null);
  const [usePoints, setUsePoints] = useState(false);
  const saved = props.addresses ?? [];
  const [addressId, setAddressId] = useState<string>(saved[0]?.id ?? "");
  const current = saved.find((a) => a.id === addressId);
  useEffect(() => {
    if (current?.zoneId && props.zones.some((z) => z.id === current.zoneId)) setZoneId(current.zoneId);
  }, [current?.zoneId, props.zones]);
  const [errors, setErrors] = useState<string[]>([]);
  const [pending, startTransition] = useTransition();
  const idempotencyKey = useRef<string>("");
  if (!idempotencyKey.current && typeof crypto !== "undefined") idempotencyKey.current = crypto.randomUUID();

  const methods = METHODS.filter((m) => m.id !== "CASH_ON_DELIVERY" || props.cashOnDelivery);
  const payload = useMemo(
    () => ({
      lines: lines.map((l) => ({ productId: l.productId, quantity: l.quantity, optionIds: l.optionIds, note: l.note })),
      fulfillment,
      zoneId: fulfillment === "DELIVERY" ? zoneId || null : null,
      promoCode: appliedPromo,
      usePoints,
    }),
    [lines, fulfillment, zoneId, appliedPromo, usePoints],
  );

  useEffect(() => {
    if (!ready || lines.length === 0) return;
    let cancelled = false;
    quoteAction(payload).then((q) => !cancelled && setQuote(q));
    return () => {
      cancelled = true;
    };
  }, [payload, ready, lines.length]);

  if (!ready) return <div className="h-64 animate-pulse rounded-3xl bg-mint-50" />;
  if (lines.length === 0)
    return (
      <div className="rounded-3xl bg-mint-50 p-10 text-center">
        <p className="font-bold">Ton panier est vide.</p>
        <Link href="/menu" className="mt-3 inline-block font-semibold text-mint-800 underline">Voir le menu</Link>
      </div>
    );

  const submit = (form: FormData) => {
    setErrors([]);
    startTransition(async () => {
      const r = await placeOrderAction({
        ...payload,
        idempotencyKey: idempotencyKey.current,
        customerName: String(form.get("name") ?? ""),
        customerPhone: String(form.get("phone") ?? ""),
        addressText: fulfillment === "DELIVERY" ? String(form.get("address") ?? "") : null,
        landmark: fulfillment === "DELIVERY" ? String(form.get("landmark") ?? "") : null,
        note: String(form.get("note") ?? "") || null,
        paymentMethod: method,
        saveAddressLabel: fulfillment === "DELIVERY" && form.get("saveAddress") ? String(form.get("saveLabel") || "Mon adresse") : null,
      });
      if (r.ok) {
        clear();
        router.push(`/suivi/${r.trackingToken}${method !== "CASH_ON_DELIVERY" && props.paymentMode === "live" ? "?payer=1" : ""}`);
      } else {
        setErrors(r.errors);
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
    });
  };

  const quoteErrors = quote && !quote.ok ? quote.errors : [];

  return (
    <form action={submit} className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
      <div className="flex min-w-0 flex-col gap-5">
        {(errors.length > 0 || quoteErrors.length > 0) && (
          <div role="alert" className="rounded-2xl border border-red-200 bg-red-50 p-4 text-red-900">
            {[...errors, ...quoteErrors].map((e) => (
              <p key={e} className="font-semibold">{e}</p>
            ))}
          </div>
        )}

        <Card title="Tes coordonnées">
          <Field label="Nom" name="name" defaultValue={props.defaults.name} autoComplete="name" required />
          <Field label="Téléphone" name="phone" type="tel" defaultValue={props.defaults.phone} placeholder="01 97 00 00 00" autoComplete="tel" required hint="Le livreur t'appellera sur ce numéro." />
        </Card>

        <Card title="Réception">
          <div className="grid grid-cols-2 gap-2">
            <Toggle on={fulfillment === "DELIVERY"} onClick={() => setFulfillment("DELIVERY")}>Livraison</Toggle>
            <Toggle on={fulfillment === "PICKUP"} onClick={() => props.pickupEnabled && setFulfillment("PICKUP")} disabled={!props.pickupEnabled}>
              Retrait{!props.pickupEnabled && " (bientôt)"}
            </Toggle>
          </div>
          {fulfillment === "DELIVERY" ? (
            props.zones.length === 0 ? (
              <p className="rounded-xl bg-sun-100 p-3 text-sm font-semibold">Aucune zone de livraison n&apos;est encore ouverte. Choisis le retrait ou contacte-nous.</p>
            ) : (
              <>
                <label className="flex flex-col gap-1.5">
                  <span className="font-semibold">Zone de livraison</span>
                  <select value={zoneId} onChange={(e) => setZoneId(e.target.value)} className="h-12 w-full min-w-0 rounded-xl border border-mint-200 bg-white px-3 text-base">
                    {props.zones.map((z) => (
                      <option key={z.id} value={z.id}>
                        {z.name} · {fcfa(z.fee)}{z.minOrder ? ` (min. ${fcfa(z.minOrder)})` : ""}
                      </option>
                    ))}
                  </select>
                </label>
                {saved.length > 0 && (
                  <label className="flex flex-col gap-1.5">
                    <span className="font-semibold">Mes adresses</span>
                    <select value={addressId} onChange={(e) => setAddressId(e.target.value)} className="h-12 w-full min-w-0 rounded-xl border border-mint-200 bg-white px-3 text-base">
                      {saved.map((a) => <option key={a.id} value={a.id}>{a.label} · {a.details}</option>)}
                      <option value="">Nouvelle adresse…</option>
                    </select>
                  </label>
                )}
                <Field key={`a-${addressId}`} label="Adresse (quartier, rue, maison…)" name="address" required autoComplete="street-address" defaultValue={current?.details ?? ""} />
                <Field key={`l-${addressId}`} label="Point de repère" name="landmark" placeholder="Ex. : face à la pharmacie, portail bleu" defaultValue={current?.landmark ?? ""} />
                {props.loggedIn && !current && (
                  <div className="flex flex-wrap items-center gap-3 rounded-xl bg-mint-50 p-3">
                    <label className="flex items-center gap-2 font-semibold"><input type="checkbox" name="saveAddress" defaultChecked className="h-4 w-4 accent-mint-700" /> Enregistrer cette adresse</label>
                    <input name="saveLabel" maxLength={40} placeholder="Nom : Maison, Bureau…" className="h-10 min-w-0 flex-1 rounded-lg border border-mint-200 bg-white px-3" />
                  </div>
                )}
              </>
            )
          ) : (
            <p className="rounded-xl bg-mint-50 p-3 text-sm">Retrait à : <strong>{props.pickupAddress || "adresse communiquée par WhatsApp après confirmation"}</strong></p>
          )}
          <label className="flex flex-col gap-1.5">
            <span className="font-semibold">Note (facultatif)</span>
            <textarea name="note" maxLength={500} className="min-h-20 rounded-xl border border-mint-200 p-3 text-base" placeholder="Allergie, heure souhaitée, consignes…" />
          </label>
        </Card>

        <Card title="Paiement">
          {props.paymentMode === "demo" && method !== "CASH_ON_DELIVERY" && (
            <p className="rounded-xl border border-grape-300 bg-grape-100 p-3 text-sm text-grape-800">
              <strong>Mode démonstration :</strong> le paiement en ligne n&apos;est pas encore branché. Aucun montant ne sera débité ; l&apos;équipe Fresh Mood te recontacte pour confirmer.
            </p>
          )}
          <div className="flex flex-col gap-2">
            {methods.map((m) => (
              <label key={m.id} className={`flex min-h-12 cursor-pointer flex-wrap items-center gap-x-3 gap-y-1 rounded-xl px-4 py-3 ${method === m.id ? "border-2 border-mint-700 bg-mint-50" : "border border-mint-200"}`}>
                <input type="radio" name="payment" value={m.id} checked={method === m.id} onChange={() => setMethod(m.id)} className="h-4 w-4 accent-mint-700" />
                <span className="font-semibold">{m.label}</span>
                {m.hint && <span className="text-sm text-muted">{m.hint}</span>}
              </label>
            ))}
          </div>
        </Card>
      </div>

      <aside className="flex h-fit flex-col gap-4 rounded-3xl bg-mint-50 p-6 lg:sticky lg:top-24">
        <h2 className="text-xl font-bold">Récapitulatif</h2>
        <ul className="flex flex-col gap-2 text-sm">
          {lines.map((l) => (
            <li key={l.key} className="flex justify-between gap-3">
              <span>
                {l.quantity} × {l.name}
                {l.optionLabels.length > 0 && <span className="block text-xs text-muted">{l.optionLabels.join(" · ")}</span>}
              </span>
              <span className="shrink-0 whitespace-nowrap font-semibold">{fcfa(l.unitPrice * l.quantity)}</span>
            </li>
          ))}
        </ul>
        <div className="flex gap-2">
          <label htmlFor="promo" className="sr-only">Code promo</label>
          <input id="promo" value={promo} onChange={(e) => setPromo(e.target.value.toUpperCase())} placeholder="Code promo" className="h-11 min-w-0 flex-1 rounded-xl border border-mint-200 bg-white px-3 uppercase" />
          <button type="button" onClick={() => setAppliedPromo(promo.trim() || null)} className="h-11 rounded-xl bg-grape-500 px-4 font-bold text-white hover:bg-grape-700">Appliquer</button>
        </div>
        {props.loyalty && (
          <label className={`flex items-start gap-3 rounded-xl p-3 ${props.loyalty.balance >= props.loyalty.minRedeem ? "bg-sun-100" : "bg-white/60 text-muted"}`}>
            <input type="checkbox" checked={usePoints} disabled={props.loyalty.balance < props.loyalty.minRedeem} onChange={(e) => setUsePoints(e.target.checked)} className="mt-1 h-4 w-4 accent-mint-700" />
            <span className="text-sm">
              <strong>Utiliser mes points</strong> ({props.loyalty.balance} pts = {fcfa(props.loyalty.balance * props.loyalty.pointValue)})
              {props.loyalty.balance < props.loyalty.minRedeem && <span className="block">Utilisables dès {props.loyalty.minRedeem} points.</span>}
            </span>
          </label>
        )}
        {quote?.ok && quote.warnings.map((w) => <p key={w} className="text-sm font-semibold text-grape-800">{w}</p>)}
        {quote?.ok ? (
          <dl className="flex flex-col gap-1.5 border-t border-mint-200 pt-3">
            <Row label="Sous-total" value={fcfa(quote.subtotal)} />
            {quote.discount > 0 && <Row label={`Réduction (${quote.promoApplied})`} value={`− ${fcfa(quote.discount)}`} />}
            {quote.loyaltyDiscount > 0 && <Row label={`Points fidélité (${quote.loyaltyPointsUsed} pts)`} value={`− ${fcfa(quote.loyaltyDiscount)}`} />}
            {fulfillment === "DELIVERY" && <Row label="Livraison" value={fcfa(quote.deliveryFee)} />}
            <div className="mt-1 flex justify-between text-xl font-extrabold"><dt>Total</dt><dd>{fcfa(quote.total)}</dd></div>
          </dl>
        ) : (
          <p className="text-sm text-muted">{quote ? "Corrige les points signalés pour voir le total." : "Calcul du total…"}</p>
        )}
        <button disabled={pending || !quote?.ok} className="h-14 rounded-2xl bg-mint-700 text-[17px] font-bold text-white hover:bg-mint-800 disabled:cursor-not-allowed disabled:bg-gray-300 disabled:text-gray-600">
          {pending ? "Envoi…" : method === "CASH_ON_DELIVERY" ? "Confirmer la commande" : "Commander et payer"}
        </button>
        <p className="text-xs text-muted">En commandant, tu acceptes nos <Link href="/conditions-generales" className="underline">conditions générales</Link>. Montants vérifiés par notre serveur.</p>
      </aside>
    </form>
  );
}

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="flex min-w-0 flex-col gap-4 rounded-3xl border border-mint-100 bg-white p-5">
      <h2 className="text-xl font-bold">{title}</h2>
      {children}
    </section>
  );
}

function Field(props: { label: string; name: string; hint?: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  const { label, hint, ...rest } = props;
  return (
    <label className="flex flex-col gap-1.5">
      <span className="font-semibold">{label}</span>
      <input {...rest} className="h-12 rounded-xl border border-mint-200 px-4 text-base" />
      {hint && <span className="text-xs text-muted">{hint}</span>}
    </label>
  );
}

function Toggle({ on, onClick, disabled, children }: { on: boolean; onClick: () => void; disabled?: boolean; children: React.ReactNode }) {
  return (
    <button type="button" aria-pressed={on} onClick={onClick} disabled={disabled} className={`h-12 rounded-xl font-bold ${on ? "border-2 border-mint-700 bg-mint-100" : "border border-mint-200 bg-white"} disabled:opacity-50`}>
      {children}
    </button>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between">
      <dt>{label}</dt>
      <dd className="font-semibold">{value}</dd>
    </div>
  );
}

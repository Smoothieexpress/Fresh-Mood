import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AutoRefresh } from "@/components/AutoRefresh";
import { fcfa, formatDateTime } from "@/lib/format";
import { PAYMENT_LABELS, STATUS_LABELS, trackingSteps } from "@/lib/order-status";
import { getSettings, paymentMode } from "@/lib/settings";
import { getOrderByToken } from "@/lib/tracking";
import { KkiapayButton } from "@/components/KkiapayButton";
import { kkiapayConfig } from "@/lib/kkiapay";

export const metadata: Metadata = { title: "Suivi de commande", robots: { index: false } };

export default async function TrackingPage({ params, searchParams }: PageProps<"/suivi/[token]">) {
  const { token } = await params;
  const autoPay = (await searchParams).payer === "1";
  const [order, settings] = await Promise.all([getOrderByToken(token), getSettings()]);
  if (!order) notFound();

  const steps = trackingSteps(order.fulfillment);
  const reached = new Set(order.history.map((h) => h.status));
  const currentIndex = steps.findIndex((s) => s === order.status);
  const final = ["DELIVERED", "CANCELLED", "REFUNDED"].includes(order.status);
  const payment = order.payments[0];
  const kk = kkiapayConfig();
  const payNow = order.status === "PAYMENT_PENDING" && paymentMode() === "live" && kk && payment?.provider === "kkiapay" && payment.status === "PENDING" ? payment : null;
  const whenOf = (s: string) => order.history.find((h) => h.status === s)?.createdAt;

  return (
    <div className="mx-auto max-w-3xl px-4 py-8">
      <AutoRefresh seconds={15} enabled={!final} />
      <div className={`rounded-[32px] p-7 text-white ${order.status === "CANCELLED" ? "bg-red-800" : "bg-mint-700"}`}>
        <p className="text-sm font-semibold text-mint-100">Commande {order.code} · {formatDateTime(order.createdAt)}</p>
        <h1 className="mt-1 text-4xl font-extrabold">{STATUS_LABELS[order.status]}</h1>
        <p className="mt-2 text-mint-50">
          {order.status === "PENDING_CONFIRMATION" && "Merci ! Nous vérifions ta commande, la confirmation arrive vite."}
          {order.status === "PAYMENT_PENDING" && "Ta commande est enregistrée. Le paiement doit être confirmé avant la préparation."}
          {!final && " Cette page se met à jour toute seule."}
        </p>
      </div>

      {payNow && kk && (
        <div className="mt-4 rounded-3xl border border-mint-100 bg-white p-5">
          <p className="mb-3 font-bold">Montant à payer : {fcfa(payNow.amount)}</p>
          <KkiapayButton
            token={token} amount={payNow.amount} publicKey={kk.publicKey} sandbox={kk.sandbox} reference={payNow.reference}
            phone={order.customerPhone} name={order.customerName} method={order.paymentMethod === "CARD" ? "card" : "momo"} autoOpen={autoPay}
          />
        </div>
      )}

      {order.status === "PAYMENT_PENDING" && paymentMode() === "demo" && (
        <p className="mt-4 rounded-2xl border border-grape-300 bg-grape-100 p-4 text-sm text-grape-800">
          <strong>Mode démonstration :</strong> aucun paiement en ligne n&apos;a été demandé. L&apos;équipe Fresh Mood te contacte au {order.customerPhone} pour finaliser.
        </p>
      )}

      {order.status !== "CANCELLED" && order.status !== "REFUNDED" && (
        <ol className="mt-6 flex flex-col rounded-3xl border border-mint-100 bg-white p-6">
          {steps.map((s, i) => {
            const done = reached.has(s) || (currentIndex >= 0 && i <= currentIndex);
            const current = s === order.status;
            const at = whenOf(s);
            return (
              <li key={s} className="flex gap-4">
                <div className="flex flex-col items-center">
                  <span className={`mt-0.5 h-6 w-6 rounded-full ${current ? "border-4 border-sun-100 bg-sun-300" : done ? "bg-mint-700" : "border-2 border-mint-200"}`} aria-hidden="true" />
                  {i < steps.length - 1 && <span className={`h-9 w-0.5 ${done && !current ? "bg-mint-700" : "bg-mint-100"}`} aria-hidden="true" />}
                </div>
                <div className={done ? "" : "text-muted"}>
                  <p className="font-bold">{STATUS_LABELS[s]}{current && <span className="sr-only"> (étape actuelle)</span>}</p>
                  {at && <p className="text-xs text-muted">{formatDateTime(at)}</p>}
                </div>
              </li>
            );
          })}
        </ol>
      )}

      <section className="mt-6 grid gap-4 md:grid-cols-2">
        <div className="rounded-3xl bg-mint-50 p-5 text-sm">
          <h2 className="mb-2 text-lg font-bold">{order.fulfillment === "DELIVERY" ? "Livraison" : "Retrait"}</h2>
          {order.fulfillment === "DELIVERY" ? (
            <>
              <p>{order.addressText}</p>
              {order.landmark && <p className="text-muted">Repère : {order.landmark}</p>}
              {order.zoneName && <p className="text-muted">Zone : {order.zoneName}</p>}
            </>
          ) : (
            <p>{settings.pickupAddress || "Adresse communiquée à la confirmation."}</p>
          )}
          <p className="mt-2 text-xs text-muted">Pas de suivi GPS en direct : le livreur t&apos;appelle à l&apos;arrivée.</p>
        </div>
        <div className="rounded-3xl bg-mint-50 p-5 text-sm">
          <h2 className="mb-2 text-lg font-bold">Paiement</h2>
          <p>{PAYMENT_LABELS[order.paymentMethod]}</p>
          {payment && <p className="text-muted">Statut : {payment.status === "SUCCEEDED" ? "payé" : payment.status === "PENDING" ? "en attente" : payment.status === "REFUNDED" ? "remboursé" : "non abouti"} · réf. {payment.reference}</p>}
        </div>
      </section>

      <section className="mt-6 rounded-3xl border border-mint-100 p-5">
        <h2 className="mb-3 text-lg font-bold">Ta commande</h2>
        <ul className="flex flex-col gap-2">
          {order.items.map((it) => (
            <li key={it.id} className="flex justify-between gap-3">
              <span>
                {it.quantity} × {it.productName}
                {it.options.length > 0 && <span className="block text-sm text-muted">{it.options.map((o) => o.optionName).join(" · ")}</span>}
              </span>
              <span className="font-semibold">{fcfa(it.lineTotal)}</span>
            </li>
          ))}
        </ul>
        <dl className="mt-3 flex flex-col gap-1 border-t border-mint-100 pt-3 text-sm">
          <div className="flex justify-between"><dt>Sous-total</dt><dd>{fcfa(order.subtotal)}</dd></div>
          {order.discount > 0 && <div className="flex justify-between"><dt>Réduction ({order.promoCode})</dt><dd>− {fcfa(order.discount)}</dd></div>}
          {order.fulfillment === "DELIVERY" && <div className="flex justify-between"><dt>Livraison</dt><dd>{fcfa(order.deliveryFee)}</dd></div>}
          <div className="flex justify-between text-lg font-extrabold"><dt>Total</dt><dd>{fcfa(order.total)}</dd></div>
        </dl>
      </section>

      <div className="mt-6 grid gap-3 sm:grid-cols-2">
        {settings.whatsappNumber && (
          <a href={`https://wa.me/${settings.whatsappNumber}?text=${encodeURIComponent(`Bonjour, au sujet de ma commande ${order.code}`)}`} target="_blank" rel="noopener noreferrer" className="flex h-14 items-center justify-center rounded-2xl bg-[#25D366] font-bold text-[#0B2B17]">
            Une question ? WhatsApp
          </a>
        )}
        <Link href={`/recu/${token}`} className="flex h-14 items-center justify-center rounded-2xl border-2 border-ink font-bold hover:bg-ink hover:text-white">
          Voir / imprimer le reçu
        </Link>
      </div>
      <p className="mt-4 text-center text-xs text-muted">Garde ce lien : il permet de suivre ta commande sans compte.</p>
    </div>
  );
}

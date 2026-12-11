import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PrintButton } from "@/components/PrintButton";
import { fcfa, formatDateTime } from "@/lib/format";
import { PAYMENT_LABELS, STATUS_LABELS } from "@/lib/order-status";
import { getOrderByToken } from "@/lib/tracking";

export const metadata: Metadata = { title: "Reçu", robots: { index: false } };

export default async function ReceiptPage({ params }: PageProps<"/recu/[token]">) {
  const order = await getOrderByToken((await params).token);
  if (!order) notFound();
  const paid = order.payments.some((p) => p.status === "SUCCEEDED");
  return (
    <div className="mx-auto w-full max-w-xl p-8 text-sm">
      <div className="flex items-start justify-between">
        <div>
          <p className="font-display text-2xl font-extrabold">Fresh Mood</p>
          <p className="text-muted">Cotonou · Abomey-Calavi, Bénin</p>
        </div>
        <PrintButton />
      </div>
      <h1 className="mt-6 text-xl font-bold">{paid ? "Reçu" : "Récapitulatif de commande"} {order.code}</h1>
      <p className="text-muted">{formatDateTime(order.createdAt)} · {STATUS_LABELS[order.status]}</p>
      <p className="mt-3">{order.customerName} · {order.customerPhone}</p>
      <table className="mt-5 w-full border-collapse">
        <thead><tr className="border-b text-left"><th className="py-2">Article</th><th className="py-2 text-right">Qté</th><th className="py-2 text-right">Montant</th></tr></thead>
        <tbody>
          {order.items.map((it) => (
            <tr key={it.id} className="border-b border-mint-100 align-top">
              <td className="py-2">{it.productName}{it.options.length > 0 && <div className="text-xs text-muted">{it.options.map((o) => o.optionName).join(", ")}</div>}</td>
              <td className="py-2 text-right">{it.quantity}</td>
              <td className="py-2 text-right">{fcfa(it.lineTotal)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <dl className="ml-auto mt-4 flex w-60 flex-col gap-1">
        <div className="flex justify-between"><dt>Sous-total</dt><dd>{fcfa(order.subtotal)}</dd></div>
        {order.discount > 0 && <div className="flex justify-between"><dt>Réduction</dt><dd>− {fcfa(order.discount)}</dd></div>}
        {order.deliveryFee > 0 && <div className="flex justify-between"><dt>Livraison</dt><dd>{fcfa(order.deliveryFee)}</dd></div>}
        <div className="flex justify-between text-base font-bold"><dt>Total</dt><dd>{fcfa(order.total)}</dd></div>
      </dl>
      <p className="mt-6">Paiement : {PAYMENT_LABELS[order.paymentMethod]} — {paid ? "payé" : "non encore payé"}.</p>
      {!paid && <p className="mt-1 text-xs text-muted">Ce document n&apos;est pas une preuve de paiement.</p>}
    </div>
  );
}

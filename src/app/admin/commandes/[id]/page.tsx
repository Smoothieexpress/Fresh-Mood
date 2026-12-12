import Link from "next/link";
import { notFound } from "next/navigation";
import { markPaymentReceivedAction, setOrderStatusAction } from "@/actions/admin";
import { assignCourierAction } from "@/actions/delivery";
import { ErrorBanner, PageHeader, Panel } from "@/components/admin/ui";
import { requirePermission } from "@/lib/auth";
import { db } from "@/lib/db";
import { fcfa, formatDateTime } from "@/lib/format";
import { PAYMENT_LABELS, STATUS_LABELS, STATUS_TONE, allowedNextStatuses } from "@/lib/order-status";
import { can } from "@/lib/permissions";

export const metadata = { title: "Commande" };

const ACTION_LABELS: Record<string, string> = {
  CONFIRMED: "Confirmer", PREPARING: "Lancer la préparation", READY: "Marquer prête", OUT_FOR_DELIVERY: "Partie en livraison",
  DELIVERED: "Marquer livrée", CANCELLED: "Annuler", REFUNDED: "Marquer remboursée",
};

export default async function OrderDetail({ params, searchParams }: PageProps<"/admin/commandes/[id]">) {
  const user = await requirePermission("orders.view");
  const { id } = await params;
  const sp = await searchParams;
  const order = await db.order.findUnique({
    where: { id },
    include: {
      items: { include: { options: true } },
      payments: { orderBy: { createdAt: "desc" } },
      history: { orderBy: { createdAt: "asc" }, include: { changedBy: { select: { name: true } } } },
      courier: { select: { id: true, name: true, phone: true } },
    },
  });
  if (!order) notFound();
  const canAssign = order.fulfillment === "DELIVERY" && can(user.role, "deliveries.assign") && !["DELIVERED", "CANCELLED", "REFUNDED"].includes(order.status);
  const couriers = canAssign ? await db.user.findMany({ where: { role: "COURIER", isActive: true }, orderBy: { name: "asc" }, select: { id: true, name: true } }) : [];
  const paid = order.payments.some((p) => p.status === "SUCCEEDED");
  const next = can(user.role, "orders.manage") ? allowedNextStatuses(order.status, order.fulfillment, paid) : [];
  const pendingPayment = order.payments.find((p) => p.status === "PENDING" && p.provider !== "cash");
  const back = `/admin/commandes/${order.id}`;

  return (
    <div className="flex flex-col gap-5">
      <Link href="/admin/commandes" className="text-sm font-semibold text-mint-800 hover:underline">← Toutes les commandes</Link>
      <PageHeader
        title={`Commande ${order.code}`}
        sub={`Reçue le ${formatDateTime(order.createdAt)}`}
        action={<span className={`rounded-full px-4 py-2 font-bold ${STATUS_TONE[order.status]}`}>{STATUS_LABELS[order.status]}</span>}
      />
      <ErrorBanner message={sp.erreur} />

      {next.length > 0 && (
        <Panel title="Actions">
          <div className="flex flex-wrap gap-2">
            {next.map((s) => (
              <form key={s} action={setOrderStatusAction}>
                <input type="hidden" name="orderId" value={order.id} />
                <input type="hidden" name="to" value={s} />
                <input type="hidden" name="back" value={back} />
                <button className={`rounded-xl px-4 py-2.5 font-bold ${s === "CANCELLED" ? "border border-red-300 text-red-800 hover:bg-red-50" : "bg-mint-700 text-white hover:bg-mint-800"}`}>{ACTION_LABELS[s]}</button>
              </form>
            ))}
            <Link href={`/admin/commandes/${order.id}/bon`} className="rounded-xl border border-mint-200 px-4 py-2.5 font-bold hover:bg-mint-50">Imprimer le bon de préparation</Link>
          </div>
          {order.status === "PAYMENT_PENDING" && !paid && <p className="mt-3 text-sm text-muted">La commande ne peut être confirmée qu&apos;après réception du paiement.</p>}
        </Panel>
      )}

      {order.fulfillment === "DELIVERY" && (
        <Panel title="Livreur">
          {canAssign ? (
            couriers.length === 0 ? <p className="text-sm text-muted">Aucun livreur actif. Crée un utilisateur avec le rôle Livreur dans <Link href="/admin/utilisateurs" className="underline">Utilisateurs</Link>.</p> : (
              <form action={assignCourierAction} className="flex flex-wrap items-center gap-2">
                <input type="hidden" name="orderId" value={order.id} /><input type="hidden" name="back" value={back} />
                <label htmlFor="courierId" className="text-sm font-semibold">Affecter à</label>
                <select id="courierId" name="courierId" defaultValue={order.courierId ?? ""} className="h-11 rounded-xl border border-mint-200 bg-white px-3">
                  <option value="">— Aucun —</option>
                  {couriers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
                <button className="h-11 rounded-xl bg-mint-700 px-4 font-bold text-white">Enregistrer</button>
              </form>
            )
          ) : <p className="text-sm">{order.courier ? `${order.courier.name} (${order.courier.phone})` : "Aucun livreur affecté."}</p>}
        </Panel>
      )}

      <div className="grid gap-5 xl:grid-cols-[1.5fr_1fr]">
        <Panel title="Articles">
          <ul className="flex flex-col divide-y divide-mint-50">
            {order.items.map((it) => (
              <li key={it.id} className="flex justify-between gap-3 py-3">
                <div>
                  <p className="font-bold">{it.quantity} × {it.productName}</p>
                  {it.options.length > 0 && <p className="text-sm text-muted">{it.options.map((o) => `${o.groupName} : ${o.optionName}${o.priceDelta ? ` (+${fcfa(o.priceDelta)})` : ""}`).join(" · ")}</p>}
                  {it.note && <p className="mt-1 rounded-lg bg-sun-100 px-2 py-1 text-sm">Note : {it.note}</p>}
                </div>
                <p className="font-semibold">{fcfa(it.lineTotal)}</p>
              </li>
            ))}
          </ul>
          <dl className="mt-3 flex flex-col gap-1 border-t border-mint-100 pt-3 text-sm">
            <div className="flex justify-between"><dt>Sous-total</dt><dd>{fcfa(order.subtotal)}</dd></div>
            {order.discount > 0 && <div className="flex justify-between"><dt>Réduction {order.promoCode}</dt><dd>− {fcfa(order.discount)}</dd></div>}
            <div className="flex justify-between"><dt>Livraison</dt><dd>{fcfa(order.deliveryFee)}</dd></div>
            <div className="flex justify-between text-lg font-extrabold"><dt>Total</dt><dd>{fcfa(order.total)}</dd></div>
          </dl>
          {order.note && <p className="mt-4 rounded-xl bg-sun-100 p-3 text-sm"><strong>Commentaire client :</strong> {order.note}</p>}
        </Panel>

        <div className="flex flex-col gap-5">
          <Panel title="Client et réception">
            <p className="font-bold">{order.customerName}</p>
            <p><a href={`tel:${order.customerPhone}`} className="text-mint-800 underline">{order.customerPhone}</a></p>
            <p className="mt-2 text-sm">{order.fulfillment === "DELIVERY" ? `Livraison · ${order.zoneName ?? ""}` : "Retrait"}</p>
            {order.addressText && <p className="text-sm">{order.addressText}</p>}
            {order.landmark && <p className="text-sm text-muted">Repère : {order.landmark}</p>}
          </Panel>
          <Panel title="Paiement">
            <p className="text-sm">{PAYMENT_LABELS[order.paymentMethod]}</p>
            {order.payments.map((p) => (
              <p key={p.id} className="mt-1 text-sm text-muted">{p.reference} · {p.provider} · <strong>{p.status}</strong> · {fcfa(p.amount)}{p.providerRef ? ` · réf. ${p.providerRef}` : ""}</p>
            ))}
            {pendingPayment && can(user.role, "orders.manage") && (
              <form action={markPaymentReceivedAction} className="mt-3 flex flex-col gap-2 rounded-xl bg-mint-50 p-3">
                <input type="hidden" name="orderId" value={order.id} />
                <label className="text-sm font-semibold" htmlFor="providerRef">{pendingPayment.provider === "kkiapay" ? "Client débité mais commande non payée ? ID de transaction KKiaPay (vérifié auprès de KKiaPay)" : "Paiement reçu manuellement ? Référence de transaction"}</label>
                <input id="providerRef" name="providerRef" required className="h-10 rounded-lg border border-mint-200 px-3 text-sm" placeholder="ID de transaction MoMo / Moov" />
                <button className="rounded-lg bg-ink px-3 py-2 text-sm font-bold text-white">{pendingPayment.provider === "kkiapay" ? "Vérifier chez KKiaPay" : "Enregistrer le paiement"}</button>
                <p className="text-xs text-muted">À utiliser uniquement après vérification sur ton compte marchand.</p>
              </form>
            )}
          </Panel>
          <Panel title="Historique">
            <ol className="flex flex-col gap-1.5 text-sm">
              {order.history.map((h) => (
                <li key={h.id}><strong>{STATUS_LABELS[h.status]}</strong> · {formatDateTime(h.createdAt)}{h.changedBy ? ` · ${h.changedBy.name}` : ""}</li>
              ))}
            </ol>
          </Panel>
        </div>
      </div>
    </div>
  );
}

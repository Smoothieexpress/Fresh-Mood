import type { Metadata } from "next";
import Link from "next/link";
import { deleteAddressAction } from "@/actions/account";
import { logoutAction } from "@/actions/auth";
import { AddressForm } from "@/components/AddressForm";
import { ChangePasswordForm } from "@/components/AuthForms";
import { ProductCard } from "@/components/ProductCard";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { fcfa, formatDateTime } from "@/lib/format";
import { STATUS_LABELS, STATUS_TONE } from "@/lib/order-status";
import { displayPhone } from "@/lib/phone";
import { getSettings, loyaltyConfig } from "@/lib/settings";
import { SUB_STATUS_LABELS } from "@/lib/subscriptions";

export const metadata: Metadata = { title: "Mon compte", robots: { index: false } };

const REASONS: Record<string, string> = {
  "order.earned": "Commande livrée",
  "order.used": "Utilisés sur une commande",
  "order.refund": "Rendus (commande annulée)",
  "order.revoke": "Retirés (commande remboursée)",
  "admin.adjust": "Ajustement Fresh Mood",
};

export default async function AccountPage() {
  const user = await requireUser("/compte");
  const [orders, me, history, addresses, favorites, zones, settings, subscriptions] = await Promise.all([
    db.order.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      take: 20,
      include: { items: { select: { quantity: true, productName: true } } },
    }),
    db.user.findUnique({ where: { id: user.id }, select: { loyaltyPoints: true } }),
    db.loyaltyTransaction.findMany({ where: { userId: user.id }, orderBy: { createdAt: "desc" }, take: 8 }),
    db.address.findMany({ where: { userId: user.id }, orderBy: { createdAt: "desc" } }),
    db.favorite.findMany({
      where: { userId: user.id, product: { isArchived: false } },
      orderBy: { createdAt: "desc" },
      include: { product: { include: { category: { select: { slug: true, name: true, theme: true } } } } },
    }),
    db.deliveryZone.findMany({ where: { isActive: true }, orderBy: { position: "asc" }, select: { id: true, name: true } }),
    getSettings(),
    db.subscription.findMany({ where: { userId: user.id }, orderBy: { createdAt: "desc" }, take: 5 }),
  ]);
  const loyalty = loyaltyConfig(settings);
  const points = me?.loyaltyPoints ?? 0;

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 md:py-10">
      <header className="relative overflow-hidden rounded-[32px] bg-mint-900 p-6 text-white md:p-8">
        <div className="absolute -right-16 -top-16 h-56 w-56 rounded-full bg-sun-300/90" aria-hidden="true" />
        <div className="relative flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-mint-200">Mon espace</p>
            <h1 className="text-4xl font-extrabold">Bonjour {user.name.split(" ")[0]}</h1>
            <p className="mt-1 text-mint-100">{displayPhone(user.phone)}{user.email ? ` · ${user.email}` : ""}</p>
          </div>
          <form action={logoutAction}><button className="rounded-xl bg-white/10 px-4 py-2.5 font-semibold hover:bg-white/20">Se déconnecter</button></form>
        </div>
        <nav aria-label="Sections du compte" className="relative mt-6 flex flex-wrap gap-2 text-sm font-semibold">
          {[["#commandes", "Commandes"], ["#fidelite", "Fidélité"], ["#abonnements", "Abonnements"], ["#adresses", "Adresses"], ["#favoris", "Favoris"], ["#mot-de-passe", "Mot de passe"]].map(([h, l]) => (
            <a key={h} href={h} className="rounded-full bg-white/10 px-3.5 py-1.5 hover:bg-white/20">{l}</a>
          ))}
        </nav>
      </header>

      {loyalty.enabled && (
        <section id="fidelite" className="mt-6 grid gap-4 rounded-3xl bg-sun-100 p-6 md:grid-cols-[auto_1fr] md:items-center">
          <div>
            <p className="text-sm font-bold uppercase tracking-wide text-sun-800">Mes points fidélité</p>
            <p className="text-5xl font-extrabold">{points}<span className="ml-2 text-xl">pts</span></p>
            <p className="text-sm">= {fcfa(points * loyalty.pointValue)} de réduction</p>
          </div>
          <div className="text-sm">
            <p>Tu gagnes <strong>{loyalty.earnPer100} point{loyalty.earnPer100 > 1 ? "s" : ""} par tranche de 100 F</strong> à chaque commande livrée. Dès <strong>{loyalty.minRedeem} points</strong>, utilise-les au moment de commander (jusqu&apos;à {loyalty.maxPercent} % du panier).</p>
            {history.length > 0 && (
              <ul className="mt-3 flex flex-col gap-1">
                {history.map((h) => (
                  <li key={h.id} className="flex justify-between gap-3 border-t border-sun-300/60 pt-1">
                    <span>{REASONS[h.reason] ?? h.reason} · <span className="text-sun-800">{formatDateTime(h.createdAt)}</span></span>
                    <strong className={h.points > 0 ? "text-mint-800" : "text-red-800"}>{h.points > 0 ? "+" : ""}{h.points}</strong>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      )}

      <section id="commandes" className="mt-10">
        <h2 className="mb-3 text-2xl font-bold">Mes commandes</h2>
        {orders.length === 0 ? (
          <div className="rounded-3xl bg-mint-50 p-8 text-center">
            <p className="font-semibold">Aucune commande pour le moment.</p>
            <Link href="/menu" className="mt-3 inline-block rounded-xl bg-mint-700 px-5 py-3 font-bold text-white">Voir le menu</Link>
          </div>
        ) : (
          <ul className="flex flex-col gap-3">
            {orders.map((o) => (
              <li key={o.id}>
                <Link href={`/suivi/${o.trackingToken}`} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-mint-100 bg-white p-4 hover:bg-mint-50">
                  <div>
                    <p className="font-bold">{o.code} · {fcfa(o.total)}</p>
                    <p className="text-sm text-muted">{formatDateTime(o.createdAt)} · {o.items.map((i) => `${i.quantity}× ${i.productName}`).join(", ")}</p>
                  </div>
                  <span className={`rounded-full px-3 py-1 text-sm font-bold ${STATUS_TONE[o.status]}`}>{STATUS_LABELS[o.status]}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section id="abonnements" className="mt-10">
        <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
          <h2 className="text-2xl font-bold">Mes abonnements</h2>
          <Link href="/programmes" className="font-bold text-mint-800 hover:underline">Voir les programmes →</Link>
        </div>
        {subscriptions.length === 0 ? (
          <p className="rounded-2xl bg-mint-50 p-5 text-sm">Pas encore d&apos;abonnement. Les programmes te livrent tes repas de la semaine sans recommander chaque jour.</p>
        ) : (
          <ul className="flex flex-col gap-3">
            {subscriptions.map((s) => (
              <li key={s.id}>
                <Link href={`/compte/abonnements/${s.code}`} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-mint-100 bg-white p-4 hover:bg-mint-50">
                  <div>
                    <p className="font-bold">{s.planName} · {fcfa(s.price)}</p>
                    <p className="text-sm text-muted">{s.code} · début le {s.startDate.toLocaleDateString("fr-FR", { timeZone: "Africa/Porto-Novo" })}</p>
                  </div>
                  <span className="rounded-full bg-mint-100 px-3 py-1 text-sm font-bold text-mint-900">{SUB_STATUS_LABELS[s.status]}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section id="adresses" className="mt-10 grid gap-6 md:grid-cols-2">
        <div>
          <h2 className="mb-3 text-2xl font-bold">Mes adresses</h2>
          {addresses.length === 0 ? (
            <p className="rounded-2xl bg-mint-50 p-5 text-sm">Aucune adresse enregistrée. Ajoute-en une pour commander plus vite.</p>
          ) : (
            <ul className="flex flex-col gap-2">
              {addresses.map((a) => (
                <li key={a.id} className="flex items-start justify-between gap-3 rounded-2xl border border-mint-100 bg-white p-4">
                  <div>
                    <p className="font-bold">{a.label}{a.district ? <span className="font-normal text-muted"> · {a.district}</span> : null}</p>
                    <p className="text-sm">{a.details}</p>
                    {a.landmark && <p className="text-sm text-muted">Repère : {a.landmark}</p>}
                  </div>
                  <form action={deleteAddressAction}>
                    <input type="hidden" name="id" value={a.id} />
                    <button className="text-sm font-semibold text-red-800 hover:underline" aria-label={`Supprimer l'adresse ${a.label}`}>Supprimer</button>
                  </form>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="rounded-3xl border border-mint-100 bg-white p-5">
          <h3 className="mb-3 font-bold">Ajouter une adresse</h3>
          <AddressForm zones={zones} />
        </div>
      </section>

      <section id="favoris" className="mt-10">
        <h2 className="mb-3 text-2xl font-bold">Mes favoris</h2>
        {favorites.length === 0 ? (
          <p className="rounded-2xl bg-mint-50 p-5 text-sm">Touche le cœur ♡ sur un plat ou un smoothie pour le retrouver ici.</p>
        ) : (
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            {favorites.map((f) => <ProductCard key={f.productId} product={f.product} compact />)}
          </div>
        )}
      </section>

      <section id="mot-de-passe" className="mt-10 max-w-md rounded-3xl border border-mint-100 bg-white p-5">
        <h2 className="mb-3 text-xl font-bold">Changer mon mot de passe</h2>
        <ChangePasswordForm />
      </section>
    </div>
  );
}

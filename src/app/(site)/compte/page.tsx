import type { Metadata } from "next";
import Link from "next/link";
import { logoutAction } from "@/actions/auth";
import { ChangePasswordForm } from "@/components/AuthForms";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { fcfa, formatDateTime } from "@/lib/format";
import { STATUS_LABELS, STATUS_TONE } from "@/lib/order-status";
import { displayPhone } from "@/lib/phone";

export const metadata: Metadata = { title: "Mon compte", robots: { index: false } };

export default async function AccountPage() {
  const user = await requireUser("/compte");
  const orders = await db.order.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
    take: 50,
    include: { items: { select: { quantity: true, productName: true } } },
  });
  return (
    <div className="mx-auto max-w-4xl px-4 py-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-4xl font-extrabold">Bonjour {user.name.split(" ")[0]}</h1>
          <p className="mt-1 text-muted">{displayPhone(user.phone)}{user.email ? ` · ${user.email}` : ""}</p>
        </div>
        <form action={logoutAction}><button className="rounded-xl border border-mint-200 px-4 py-2.5 font-semibold hover:bg-mint-50">Se déconnecter</button></form>
      </div>

      <h2 className="mb-3 mt-10 text-2xl font-bold">Mes commandes</h2>
      {orders.length === 0 ? (
        <div className="rounded-3xl bg-mint-50 p-8 text-center">
          <p className="font-semibold">Aucune commande pour le moment.</p>
          <Link href="/menu" className="mt-3 inline-block rounded-xl bg-mint-700 px-5 py-3 font-bold text-white">Voir le menu</Link>
        </div>
      ) : (
        <ul className="flex flex-col gap-3">
          {orders.map((o) => (
            <li key={o.id}>
              <Link href={`/suivi/${o.trackingToken}`} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-mint-100 p-4 hover:bg-mint-50">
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

      <section id="mot-de-passe" className="mt-10 max-w-md rounded-3xl border border-mint-100 p-5">
        <h2 className="mb-3 text-xl font-bold">Changer mon mot de passe</h2>
        <ChangePasswordForm />
      </section>

      <div className="mt-10 grid gap-4 sm:grid-cols-2">
        <div className="rounded-3xl border border-dashed border-mint-200 p-5">
          <h2 className="font-bold">Abonnements et programmes</h2>
          <p className="mt-1 text-sm text-muted">Disponibles dans une prochaine version.</p>
        </div>
        <div className="rounded-3xl border border-dashed border-mint-200 p-5">
          <h2 className="font-bold">Adresses et favoris</h2>
          <p className="mt-1 text-sm text-muted">Bientôt : enregistre tes adresses avec point de repère.</p>
        </div>
      </div>
    </div>
  );
}

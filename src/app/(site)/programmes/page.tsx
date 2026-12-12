import type { Metadata } from "next";
import Link from "next/link";
import { db } from "@/lib/db";
import { fcfa } from "@/lib/format";
import { planDeliveries } from "@/lib/subscriptions";

export const metadata: Metadata = {
  title: "Programmes et abonnements",
  description: "Tes repas de la semaine planifiés et livrés à Cotonou et Abomey-Calavi : choisis ta formule, tes jours et ton créneau.",
};
export const dynamic = "force-dynamic";

export default async function Programmes() {
  const plans = await db.subscriptionPlan.findMany({ where: { isActive: true }, orderBy: [{ position: "asc" }, { price: "asc" }], include: { category: { select: { name: true } } } });
  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <h1 className="text-4xl font-extrabold md:text-5xl">Programmes et abonnements</h1>
      <p className="mt-3 max-w-2xl text-lg text-muted">Tes repas planifiés à l&apos;avance, livrés les jours de ton choix. Tu choisis la date de début, tes jours et ton créneau ; tu peux reporter une livraison jusqu&apos;à 48 h avant.</p>

      {plans.length === 0 ? (
        <div className="mt-10 rounded-3xl bg-mint-50 p-8">
          <p className="text-lg font-bold">Les formules sont en cours de préparation.</p>
          <p className="mt-2 text-muted">Écris-nous sur WhatsApp ou via la page Contact pour être prévenu·e du lancement, ou pour une offre entreprise / salle de sport.</p>
          <Link href="/contact" className="mt-4 inline-block rounded-xl bg-ink px-5 py-3 font-bold text-white">Nous contacter</Link>
        </div>
      ) : (
        <div className="mt-10 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {plans.map((p) => {
            const n = planDeliveries(p);
            const meals = n * p.mealsPerDay;
            return (
              <article key={p.id} className="flex flex-col gap-3 rounded-3xl border border-mint-100 bg-white p-6 shadow-sm">
                {p.category && <p className="text-sm font-bold uppercase tracking-wide text-mint-700">{p.category.name}</p>}
                <h2 className="text-2xl font-extrabold">{p.name}</h2>
                {p.description && <p className="text-muted">{p.description}</p>}
                <ul className="flex flex-col gap-1 text-sm">
                  <li>• {p.mealsPerDay} repas par jour, {p.daysPerWeek} jour(s) par semaine</li>
                  <li>• {p.weeks} semaine(s) — {n} livraison(s), {meals} repas</li>
                  <li>• Livraison incluse</li>
                </ul>
                <p className="mt-auto pt-2 text-3xl font-extrabold">{fcfa(p.price)}</p>
                <p className="-mt-2 text-sm text-muted">soit {fcfa(Math.round(p.price / Math.max(1, meals)))} par repas</p>
                <Link href={`/programmes/${p.slug}`} className="rounded-xl bg-mint-700 px-5 py-3 text-center font-bold text-white hover:bg-mint-800">Choisir ce programme</Link>
              </article>
            );
          })}
        </div>
      )}

      <section className="mt-14 grid gap-6 md:grid-cols-3">
        {[
          ["1. Choisis ta formule", "Nombre de jours, durée et créneau (midi ou soir)."],
          ["2. Règle ton abonnement", "L'abonnement démarre dès réception du paiement. Nous te contactons pour le finaliser."],
          ["3. Reçois tes repas", "Suis ton calendrier dans « Mon compte » et reporte une livraison si besoin, 48 h avant."],
        ].map(([h, t]) => (
          <div key={h} className="rounded-3xl bg-mint-50 p-6"><h2 className="text-lg font-bold">{h}</h2><p className="mt-1 text-muted">{t}</p></div>
        ))}
      </section>
      <p className="mt-8 text-sm text-muted">Les programmes ne sont pas des régimes médicaux. En cas de pathologie ou d&apos;allergie, demande conseil à un professionnel de santé et signale-le dans la note.</p>
    </div>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { SubscribeForm } from "@/components/SubscribeForm";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { fcfa } from "@/lib/format";
import { getSettings } from "@/lib/settings";
import { SLOTS, WEEKDAYS, earliestStart, planDeliveries, toInputDate } from "@/lib/subscriptions";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const plan = await db.subscriptionPlan.findUnique({ where: { slug: (await params).slug } });
  return { title: plan ? `Programme ${plan.name}` : "Programme" };
}

export default async function PlanPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const [plan, user, zones, settings] = await Promise.all([
    db.subscriptionPlan.findFirst({ where: { slug, isActive: true } }),
    getCurrentUser(),
    db.deliveryZone.findMany({ where: { isActive: true }, orderBy: [{ city: "asc" }, { position: "asc" }] }),
    getSettings(),
  ]);
  if (!plan) notFound();
  const addresses = user ? await db.address.findMany({ where: { userId: user.id }, orderBy: { createdAt: "desc" }, take: 10 }) : [];
  const min = earliestStart(new Date());
  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <Link href="/programmes" className="text-sm font-semibold text-mint-800 hover:underline">← Tous les programmes</Link>
      <h1 className="mt-3 text-4xl font-extrabold">{plan.name}</h1>
      {plan.description && <p className="mt-2 text-lg text-muted">{plan.description}</p>}
      <p className="mt-4 rounded-2xl bg-mint-50 p-4">
        <strong>{fcfa(plan.price)}</strong> · {planDeliveries(plan)} livraison(s) sur {plan.weeks} semaine(s), {plan.mealsPerDay} repas par livraison, livraison incluse.
      </p>
      {!user ? (
        <div className="mt-8 rounded-3xl border border-mint-100 bg-white p-6">
          <p className="font-bold">Connecte-toi pour t&apos;abonner.</p>
          <p className="mt-1 text-muted">Ton abonnement et ton calendrier de livraisons seront dans ton compte.</p>
          <div className="mt-4 flex flex-wrap gap-3">
            <Link href={`/connexion?suite=/programmes/${plan.slug}`} className="rounded-xl bg-mint-700 px-5 py-3 font-bold text-white">Se connecter</Link>
            <Link href={`/inscription?suite=/programmes/${plan.slug}`} className="rounded-xl border border-mint-200 px-5 py-3 font-bold">Créer un compte</Link>
          </div>
        </div>
      ) : (
        <SubscribeForm
          planId={plan.id}
          daysPerWeek={plan.daysPerWeek}
          minDate={toInputDate(min)}
          weekdays={WEEKDAYS.map((label, i) => ({ value: i + 1, label }))}
          slots={Object.entries(SLOTS).map(([value, label]) => ({ value, label }))}
          zones={zones.map((z) => ({ id: z.id, name: `${z.name} (${z.city})` }))}
          addresses={addresses.map((a) => ({ id: a.id, label: a.label, details: a.details ?? a.district, landmark: a.landmark ?? "", zoneId: a.zoneId }))}
          pickupEnabled={settings.pickupEnabled === "true"}
        />
      )}
    </div>
  );
}

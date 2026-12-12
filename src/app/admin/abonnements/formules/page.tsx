import Link from "next/link";
import { savePlanAction } from "@/actions/subscriptions";
import { ErrorBanner, PageHeader, Panel, inputCls, labelCls } from "@/components/admin/ui";
import { requirePermission } from "@/lib/auth";
import { db } from "@/lib/db";
import { fcfa } from "@/lib/format";
import { planDeliveries } from "@/lib/subscriptions";

export const metadata = { title: "Formules d'abonnement" };

type Plan = { id: string; name: string; description: string | null; categoryId: string | null; mealsPerDay: number; daysPerWeek: number; weeks: number; price: number; position: number; isActive: boolean };

function PlanForm({ plan, categories }: { plan?: Plan; categories: { id: string; name: string }[] }) {
  return (
    <form action={savePlanAction} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      {plan && <input type="hidden" name="id" value={plan.id} />}
      <label className={`${labelCls} lg:col-span-2`}>Nom<input name="name" required maxLength={80} defaultValue={plan?.name} className={inputCls} placeholder="ex. Fresh Fit 5 jours" /></label>
      <label className={labelCls}>Gamme liée
        <select name="categoryId" defaultValue={plan?.categoryId ?? ""} className={inputCls}><option value="">—</option>{categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
      </label>
      <label className={labelCls}>Prix total (FCFA, livraison incluse)<input name="price" type="number" min={100} required defaultValue={plan?.price} className={inputCls} /></label>
      <label className={labelCls}>Repas par livraison<input name="mealsPerDay" type="number" min={1} max={5} required defaultValue={plan?.mealsPerDay ?? 1} className={inputCls} /></label>
      <label className={labelCls}>Jours par semaine<input name="daysPerWeek" type="number" min={1} max={7} required defaultValue={plan?.daysPerWeek ?? 5} className={inputCls} /></label>
      <label className={labelCls}>Semaines<input name="weeks" type="number" min={1} max={12} required defaultValue={plan?.weeks ?? 1} className={inputCls} /></label>
      <label className={labelCls}>Ordre<input name="position" type="number" min={0} max={999} defaultValue={plan?.position ?? 0} className={inputCls} /></label>
      <label className={`${labelCls} sm:col-span-2 lg:col-span-3`}>Description<textarea name="description" maxLength={600} rows={2} defaultValue={plan?.description ?? ""} className="rounded-xl border border-mint-200 p-3" /></label>
      <div className="flex items-end gap-3">
        {plan && <label className="flex items-center gap-2 text-sm font-semibold"><input type="checkbox" name="isActive" defaultChecked={plan.isActive} className="size-4" /> En vente</label>}
        <button className="h-11 rounded-xl bg-mint-700 px-4 font-bold text-white">{plan ? "Enregistrer" : "Créer la formule"}</button>
      </div>
    </form>
  );
}

export default async function Plans({ searchParams }: { searchParams: Promise<{ erreur?: string }> }) {
  await requirePermission("subscriptions.manage");
  const sp = await searchParams;
  const [plans, categories] = await Promise.all([
    db.subscriptionPlan.findMany({ orderBy: [{ position: "asc" }, { price: "asc" }], include: { _count: { select: { subscriptions: true } } } }),
    db.category.findMany({ orderBy: { position: "asc" }, select: { id: true, name: true } }),
  ]);
  return (
    <div className="flex flex-col gap-5">
      <Link href="/admin/abonnements" className="text-sm font-semibold text-mint-800 hover:underline">← Abonnements</Link>
      <PageHeader title="Formules d'abonnement" sub="Visibles sur la page publique /programmes. Le prix est figé sur chaque abonnement au moment de la souscription." />
      <ErrorBanner message={sp.erreur} />
      <Panel title="Nouvelle formule"><PlanForm categories={categories} /></Panel>
      {plans.map((p) => (
        <Panel key={p.id} title={`${p.name} — ${fcfa(p.price)} · ${planDeliveries(p)} livraison(s) · ${p._count.subscriptions} abonnement(s)${p.isActive ? "" : " · retirée de la vente"}`}>
          <PlanForm plan={p} categories={categories} />
        </Panel>
      ))}
    </div>
  );
}

import { savePromoAction } from "@/actions/admin";
import { ActionForm } from "@/components/admin/ActionForm";
import { PageHeader, Panel, inputCls, labelCls } from "@/components/admin/ui";
import { requirePermission } from "@/lib/auth";
import { db } from "@/lib/db";

export const metadata = { title: "Promotions" };

const day = (d: Date | null) => (d ? d.toISOString().slice(0, 10) : "");

export default async function PromosAdmin() {
  await requirePermission("promos.manage");
  const [promos, cats] = await Promise.all([db.promoCode.findMany({ orderBy: { createdAt: "desc" } }), db.category.findMany({ orderBy: { position: "asc" } })]);
  const Fields = ({ p }: { p?: (typeof promos)[number] }) => (
    <>
      {p && <input type="hidden" name="id" value={p.id} />}
      <div className="grid gap-3 sm:grid-cols-4">
        <label className={labelCls}>Code<input name="code" required defaultValue={p?.code} className={`${inputCls} uppercase`} /></label>
        <label className={labelCls}>Type<select name="type" defaultValue={p?.type ?? "PERCENT"} className={inputCls}><option value="PERCENT">Pourcentage</option><option value="FIXED">Montant fixe (FCFA)</option></select></label>
        <label className={labelCls}>Valeur<input name="value" type="number" min={1} required defaultValue={p?.value} className={inputCls} /></label>
        <label className={labelCls}>Achat minimum<input name="minOrder" type="number" min={0} defaultValue={p?.minOrder ?? 0} className={inputCls} /></label>
        <label className={labelCls}>Début<input name="startsAt" type="date" defaultValue={day(p?.startsAt ?? null)} className={inputCls} /></label>
        <label className={labelCls}>Fin<input name="endsAt" type="date" defaultValue={day(p?.endsAt ?? null)} className={inputCls} /></label>
        <label className={labelCls}>Utilisations max<input name="maxUses" type="number" min={1} defaultValue={p?.maxUses ?? ""} className={inputCls} /></label>
        <label className={labelCls}>Gamme<select name="categoryId" defaultValue={p?.categoryId ?? ""} className={inputCls}><option value="">Tout le menu</option>{cats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
      </div>
      <div className="flex flex-wrap gap-4 text-sm">
        <label className="flex items-center gap-2"><input type="checkbox" name="firstOrderOnly" defaultChecked={p?.firstOrderOnly} className="h-4 w-4 accent-mint-700" />Première commande uniquement</label>
        <label className="flex items-center gap-2"><input type="checkbox" name="isActive" defaultChecked={p?.isActive ?? true} className="h-4 w-4 accent-mint-700" />Actif</label>
        {p && <span className="text-muted">Utilisé {p.usedCount} fois</span>}
      </div>
    </>
  );
  return (
    <div className="flex flex-col gap-4">
      <PageHeader title="Promotions" sub="Codes de réduction. Ils sont vérifiés par le serveur à chaque commande." />
      <Panel title="Nouveau code"><ActionForm action={savePromoAction} submit="Créer le code" resetOnSuccess><Fields /></ActionForm></Panel>
      {promos.map((p) => <Panel key={p.id}><ActionForm action={savePromoAction}><Fields p={p} /></ActionForm></Panel>)}
    </div>
  );
}

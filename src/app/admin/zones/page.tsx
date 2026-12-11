import { saveZoneAction } from "@/actions/admin";
import { ActionForm } from "@/components/admin/ActionForm";
import { PageHeader, Panel, inputCls, labelCls } from "@/components/admin/ui";
import { requirePermission } from "@/lib/auth";
import { db } from "@/lib/db";

export const metadata = { title: "Zones de livraison" };

type Z = { id: string; name: string; city: string; fee: number; minOrder: number; position: number; isActive: boolean };

function Fields({ z }: { z?: Z }) {
  return (
    <>
      {z && <input type="hidden" name="id" value={z.id} />}
      <div className="grid gap-3 sm:grid-cols-5">
        <label className={labelCls}>Zone<input name="name" required defaultValue={z?.name} placeholder="ex. Fidjrossè" className={inputCls} /></label>
        <label className={labelCls}>Ville<select name="city" defaultValue={z?.city ?? "Cotonou"} className={inputCls}><option>Cotonou</option><option>Abomey-Calavi</option><option>Porto-Novo</option><option>Autre</option></select></label>
        <label className={labelCls}>Frais (FCFA)<input name="fee" type="number" min={0} required defaultValue={z?.fee} className={inputCls} /></label>
        <label className={labelCls}>Minimum (FCFA)<input name="minOrder" type="number" min={0} defaultValue={z?.minOrder ?? 0} className={inputCls} /></label>
        <label className={labelCls}>Ordre<input name="position" type="number" defaultValue={z?.position ?? 0} className={inputCls} /></label>
      </div>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="isActive" defaultChecked={z?.isActive ?? true} className="h-4 w-4 accent-mint-700" />Zone ouverte</label>
    </>
  );
}

export default async function ZonesAdmin() {
  await requirePermission("zones.manage");
  const zones = await db.deliveryZone.findMany({ orderBy: [{ city: "asc" }, { position: "asc" }] });
  return (
    <div className="flex flex-col gap-4">
      <PageHeader title="Zones de livraison" sub="Frais et minimum de commande par zone. Une zone fermée n'est plus proposée aux clients." />
      {zones.map((z) => <Panel key={z.id}><ActionForm action={saveZoneAction}><Fields z={z} /></ActionForm></Panel>)}
      <Panel title="Nouvelle zone"><ActionForm action={saveZoneAction} submit="Ajouter la zone" resetOnSuccess><Fields /></ActionForm></Panel>
    </div>
  );
}

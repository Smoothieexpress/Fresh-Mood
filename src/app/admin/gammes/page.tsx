import { saveCategoryAction } from "@/actions/admin";
import { ActionForm } from "@/components/admin/ActionForm";
import { PageHeader, Panel, inputCls, labelCls } from "@/components/admin/ui";
import { requirePermission } from "@/lib/auth";
import { db } from "@/lib/db";

export const metadata = { title: "Gammes" };

const THEMES = [["mint", "Vert menthe"], ["dark", "Vert foncé"], ["grape", "Violet raisin"], ["sun", "Jaune énergie"]];

function Fields({ c }: { c?: { id: string; name: string; tagline: string | null; description: string | null; theme: string; position: number; isActive: boolean } }) {
  return (
    <>
      {c && <input type="hidden" name="id" value={c.id} />}
      <div className="grid gap-3 sm:grid-cols-2">
        <label className={labelCls}>Nom<input name="name" required defaultValue={c?.name} className={inputCls} /></label>
        <label className={labelCls}>Accroche<input name="tagline" defaultValue={c?.tagline ?? ""} className={inputCls} /></label>
        <label className={labelCls}>Couleur<select name="theme" defaultValue={c?.theme ?? "mint"} className={inputCls}>{THEMES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
        <label className={labelCls}>Ordre<input name="position" type="number" defaultValue={c?.position ?? 0} className={inputCls} /></label>
      </div>
      <label className={labelCls}>Description<textarea name="description" defaultValue={c?.description ?? ""} rows={2} className={`${inputCls} h-auto py-2`} /></label>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="isActive" defaultChecked={c?.isActive ?? true} className="h-4 w-4 accent-mint-700" />Visible sur le site</label>
    </>
  );
}

export default async function CategoriesAdmin() {
  await requirePermission("catalog.manage");
  const cats = await db.category.findMany({ orderBy: { position: "asc" }, include: { _count: { select: { products: true } } } });
  return (
    <div className="flex flex-col gap-4">
      <PageHeader title="Gammes" sub="Les grandes familles du menu. L'adresse web d'une gamme ne change pas après sa création." />
      {cats.map((c) => (
        <Panel key={c.id} title={`${c.name} · ${c._count.products} produit(s) · /gamme/${c.slug}`}>
          <ActionForm action={saveCategoryAction}><Fields c={c} /></ActionForm>
        </Panel>
      ))}
      <Panel title="Nouvelle gamme"><ActionForm action={saveCategoryAction} submit="Créer" resetOnSuccess><Fields /></ActionForm></Panel>
    </div>
  );
}

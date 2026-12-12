import { saveIngredientAction, stockMovementAction } from "@/actions/stock";
import { inputCls, labelCls } from "@/components/admin/ui";

type Ing = { id: string; name: string; unit: string; alertThreshold: number; costPerUnit: number; isActive: boolean };

export function IngredientForm({ ing }: { ing?: Ing }) {
  return (
    <form action={saveIngredientAction} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
      {ing && <input type="hidden" name="id" value={ing.id} />}
      <label className={`${labelCls} lg:col-span-2`}>Nom<input name="name" required maxLength={80} defaultValue={ing?.name} className={inputCls} placeholder="ex. Mangue" /></label>
      <label className={labelCls}>Unité
        <select name="unit" defaultValue={ing?.unit ?? "g"} className={inputCls}><option value="g">grammes (g)</option><option value="ml">millilitres (ml)</option><option value="pièce">pièce</option></select>
      </label>
      <label className={labelCls}>Seuil d&apos;alerte<input name="alertThreshold" type="number" min={0} step="any" defaultValue={ing?.alertThreshold ?? 0} className={inputCls} /></label>
      <label className={labelCls}>Coût par unité (FCFA)<input name="costPerUnit" type="number" min={0} step="any" defaultValue={ing?.costPerUnit ?? 0} className={inputCls} /></label>
      {ing && <label className="flex items-center gap-2 text-sm font-semibold"><input type="checkbox" name="isActive" defaultChecked={ing.isActive} className="size-4" /> Suivi actif</label>}
      <button className="h-11 rounded-xl bg-mint-700 px-4 font-bold text-white sm:self-end">{ing ? "Enregistrer" : "Ajouter l'ingrédient"}</button>
    </form>
  );
}

export function MovementForm({ ingredientId, unit, back, compact = false }: { ingredientId: string; unit: string; back: string; compact?: boolean }) {
  return (
    <form action={stockMovementAction} className={`flex flex-wrap items-end gap-2 ${compact ? "" : "rounded-2xl bg-mint-50 p-3"}`}>
      <input type="hidden" name="ingredientId" value={ingredientId} /><input type="hidden" name="back" value={back} />
      <label className="sr-only" htmlFor={`k-${ingredientId}`}>Type de mouvement</label>
      <select id={`k-${ingredientId}`} name="kind" className="h-9 rounded-lg border border-mint-200 bg-white px-2 text-sm">
        <option value="purchase">+ Entrée (achat)</option><option value="waste">− Perte</option><option value="count">= Inventaire</option>
      </select>
      <label className="sr-only" htmlFor={`q-${ingredientId}`}>Quantité en {unit}</label>
      <input id={`q-${ingredientId}`} name="quantity" type="number" min={0} step="any" required placeholder={unit} className="h-9 w-24 rounded-lg border border-mint-200 px-2 text-sm" />
      {!compact && <input name="note" maxLength={200} placeholder="Note (fournisseur, raison…)" className="h-9 min-w-40 flex-1 rounded-lg border border-mint-200 px-2 text-sm" />}
      <button className="h-9 rounded-lg bg-ink px-3 text-sm font-bold text-white">OK</button>
    </form>
  );
}

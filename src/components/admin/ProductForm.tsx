"use client";

import Image from "next/image";
import { startTransition, useActionState, useState } from "react";
import { saveProductAction, type FormState } from "@/actions/admin";
import { inputCls, labelCls } from "./ui";

type Opt = { name: string; priceDelta: number; isAvailable: boolean };
type Group = { name: string; minSelect: number; maxSelect: number; options: Opt[] };

export type ProductFormValues = {
  id?: string;
  name: string;
  slug: string;
  categoryId: string;
  price: number | "";
  description: string;
  portion: string;
  prepMinutes: number | "";
  ingredients: string;
  allergens: string;
  goals: string;
  imageUrl: string;
  isAvailable: boolean;
  isFeatured: boolean;
  isNew: boolean;
  position: number;
  calories: number | "";
  proteinG: number | "";
  carbsG: number | "";
  fatG: number | "";
  fiberG: number | "";
  nutritionValidated: boolean;
  groups: Group[];
};

const GROUP_PRESETS: Record<string, Group> = {
  base: { name: "Base", minSelect: 1, maxSelect: 1, options: [{ name: "", priceDelta: 0, isAvailable: true }] },
  proteine: { name: "Protéine", minSelect: 1, maxSelect: 1, options: [{ name: "", priceDelta: 0, isAvailable: true }] },
  taille: { name: "Taille", minSelect: 1, maxSelect: 1, options: [{ name: "", priceDelta: 0, isAvailable: true }] },
  supplements: { name: "Suppléments", minSelect: 0, maxSelect: 3, options: [{ name: "", priceDelta: 0, isAvailable: true }] },
};

export function ProductForm({ values, categories, goals }: { values: ProductFormValues; categories: { id: string; name: string }[]; goals: Record<string, string> }) {
  const [state, action, pending] = useActionState<FormState, FormData>(saveProductAction, {});
  const [groups, setGroups] = useState<Group[]>(values.groups);
  const [imageUrl, setImageUrl] = useState(values.imageUrl);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState("");

  const upload = async (file: File) => {
    setUploading(true);
    setUploadError("");
    const fd = new FormData();
    fd.append("file", file);
    const res = await fetch("/api/admin/upload", { method: "POST", body: fd });
    const json = await res.json().catch(() => ({}));
    setUploading(false);
    if (res.ok) setImageUrl(json.url);
    else setUploadError(json.error ?? "Envoi impossible");
  };

  const updGroup = (i: number, patch: Partial<Group>) => setGroups((g) => g.map((x, j) => (j === i ? { ...x, ...patch } : x)));
  const updOpt = (gi: number, oi: number, patch: Partial<Opt>) =>
    setGroups((g) => g.map((x, j) => (j === gi ? { ...x, options: x.options.map((o, k) => (k === oi ? { ...o, ...patch } : o)) } : x)));

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        startTransition(() => action(fd));
      }}
      className="flex flex-col gap-5"
    >
      {values.id && <input type="hidden" name="id" value={values.id} />}
      <input type="hidden" name="imageUrl" value={imageUrl} />
      <input type="hidden" name="groups" value={JSON.stringify(groups.map((g) => ({ ...g, options: g.options.filter((o) => o.name.trim()) })))} />

      {state.error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 font-semibold text-red-900">{state.error}</p>}

      <div className="grid gap-5 xl:grid-cols-[1.4fr_1fr]">
        <section className="flex flex-col gap-4 rounded-2xl bg-white p-5">
          <h2 className="text-lg font-bold">Informations</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className={labelCls}>Nom<input name="name" required defaultValue={values.name} className={inputCls} /></label>
            <label className={labelCls}>Gamme
              <select name="categoryId" required defaultValue={values.categoryId} className={inputCls}>
                <option value="">Choisir…</option>
                {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </label>
            <label className={labelCls}>Prix de base (FCFA)<input name="price" type="number" min={0} step={1} required defaultValue={values.price} className={inputCls} /></label>
            <label className={labelCls}>Portion<input name="portion" defaultValue={values.portion} placeholder="ex. 450 g, 50 cl" className={inputCls} /></label>
            <label className={labelCls}>Temps de préparation (min)<input name="prepMinutes" type="number" min={0} defaultValue={values.prepMinutes} className={inputCls} /></label>
            <label className={labelCls}>Ordre d&apos;affichage<input name="position" type="number" defaultValue={values.position} className={inputCls} /></label>
          </div>
          <label className={labelCls}>Description<textarea name="description" defaultValue={values.description} rows={3} className={`${inputCls} h-auto py-2`} /></label>
          <label className={labelCls}>Ingrédients<textarea name="ingredients" defaultValue={values.ingredients} rows={2} className={`${inputCls} h-auto py-2`} /></label>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className={labelCls}>Allergènes (séparés par des virgules)<input name="allergens" defaultValue={values.allergens} placeholder="arachide, lait" className={inputCls} /></label>
            <label className={labelCls}>Objectifs (filtres)<input name="goals" defaultValue={values.goals} placeholder={Object.keys(goals).join(", ")} className={inputCls} />
              <span className="text-xs font-normal text-muted">Valeurs possibles : {Object.keys(goals).join(", ")}</span>
            </label>
          </div>
          <label className={labelCls}>Adresse web (slug)<input name="slug" defaultValue={values.slug} placeholder="généré depuis le nom" className={inputCls} /></label>
        </section>

        <div className="flex flex-col gap-5">
          <section className="flex flex-col gap-3 rounded-2xl bg-white p-5">
            <h2 className="text-lg font-bold">Photo</h2>
            <div className="relative aspect-square w-full overflow-hidden rounded-xl bg-mint-50">
              {imageUrl ? <Image src={imageUrl} alt="" fill sizes="400px" className="object-cover" /> : <p className="flex h-full items-center justify-center text-sm text-muted">Aucune photo : l&apos;illustration de la gamme s&apos;affiche.</p>}
            </div>
            <label className="cursor-pointer rounded-xl border border-mint-200 px-3 py-2.5 text-center font-semibold hover:bg-mint-50">
              {uploading ? "Envoi…" : imageUrl ? "Changer la photo" : "Ajouter une photo"}
              <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])} />
            </label>
            {imageUrl && <button type="button" onClick={() => setImageUrl("")} className="text-sm font-semibold text-red-800">Retirer la photo</button>}
            {uploadError && <p className="text-sm font-semibold text-red-800">{uploadError}</p>}
            <p className="text-xs text-muted">JPG, PNG ou WebP, 5 Mo max. Format carré conseillé.</p>
          </section>

          <section className="flex flex-col gap-2 rounded-2xl bg-white p-5">
            <h2 className="text-lg font-bold">Affichage</h2>
            <Check name="isAvailable" label="Disponible à la commande" defaultChecked={values.isAvailable} />
            <Check name="isFeatured" label="Mis en avant sur l'accueil" defaultChecked={values.isFeatured} />
            <Check name="isNew" label="Badge « Nouveau »" defaultChecked={values.isNew} />
          </section>

          <section className="flex flex-col gap-3 rounded-2xl bg-white p-5">
            <h2 className="text-lg font-bold">Valeurs nutritionnelles</h2>
            <p className="text-xs text-muted">Pour la recette de base. N&apos;afficher que des valeurs calculées depuis la fiche recette.</p>
            <div className="grid grid-cols-2 gap-3">
              <label className={labelCls}>Calories (kcal)<input name="calories" type="number" min={0} defaultValue={values.calories} className={inputCls} /></label>
              <label className={labelCls}>Protéines (g)<input name="proteinG" inputMode="decimal" defaultValue={values.proteinG} className={inputCls} /></label>
              <label className={labelCls}>Glucides (g)<input name="carbsG" inputMode="decimal" defaultValue={values.carbsG} className={inputCls} /></label>
              <label className={labelCls}>Lipides (g)<input name="fatG" inputMode="decimal" defaultValue={values.fatG} className={inputCls} /></label>
              <label className={labelCls}>Fibres (g)<input name="fiberG" inputMode="decimal" defaultValue={values.fiberG} className={inputCls} /></label>
            </div>
            <Check name="nutritionValidated" label="Valeurs vérifiées : les afficher aux clients" defaultChecked={values.nutritionValidated} />
          </section>
        </div>
      </div>

      <section className="flex flex-col gap-4 rounded-2xl bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-bold">Personnalisation</h2>
            <p className="text-sm text-muted">Étapes proposées au client (base, protéine, taille…). Le supplément s&apos;ajoute au prix de base.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            {Object.entries(GROUP_PRESETS).map(([k, g]) => (
              <button key={k} type="button" onClick={() => setGroups((x) => [...x, structuredClone(g)])} className="rounded-lg border border-mint-200 px-3 py-1.5 text-sm font-semibold hover:bg-mint-50">+ {g.name}</button>
            ))}
            <button type="button" onClick={() => setGroups((x) => [...x, { name: "", minSelect: 0, maxSelect: 1, options: [{ name: "", priceDelta: 0, isAvailable: true }] }])} className="rounded-lg border border-mint-200 px-3 py-1.5 text-sm font-semibold hover:bg-mint-50">+ Autre</button>
          </div>
        </div>
        {groups.length === 0 && <p className="text-sm text-muted">Aucune personnalisation : le produit s&apos;ajoute directement au panier.</p>}
        {groups.map((g, gi) => (
          <div key={gi} className="rounded-xl border border-mint-100 p-4">
            <div className="grid gap-3 sm:grid-cols-[1fr_120px_120px_auto] sm:items-end">
              <label className={labelCls}>Nom de l&apos;étape<input value={g.name} onChange={(e) => updGroup(gi, { name: e.target.value })} className={inputCls} /></label>
              <label className={labelCls}>Minimum<input type="number" min={0} value={g.minSelect} onChange={(e) => updGroup(gi, { minSelect: Number(e.target.value) })} className={inputCls} /></label>
              <label className={labelCls}>Maximum<input type="number" min={1} value={g.maxSelect} onChange={(e) => updGroup(gi, { maxSelect: Number(e.target.value) })} className={inputCls} /></label>
              <button type="button" onClick={() => setGroups((x) => x.filter((_, j) => j !== gi))} className="h-11 rounded-xl px-3 text-sm font-semibold text-red-800 hover:bg-red-50">Supprimer l&apos;étape</button>
            </div>
            <div className="mt-3 flex flex-col gap-2">
              {g.options.map((o, oi) => (
                <div key={oi} className="grid grid-cols-[1fr_130px_auto_auto] items-center gap-2">
                  <label className="sr-only" htmlFor={`o-${gi}-${oi}`}>Option</label>
                  <input id={`o-${gi}-${oi}`} value={o.name} placeholder="Nom de l'option" onChange={(e) => updOpt(gi, oi, { name: e.target.value })} className={inputCls} />
                  <label className="sr-only" htmlFor={`p-${gi}-${oi}`}>Supplément FCFA</label>
                  <input id={`p-${gi}-${oi}`} type="number" min={0} value={o.priceDelta} onChange={(e) => updOpt(gi, oi, { priceDelta: Number(e.target.value) })} className={inputCls} title="Supplément en FCFA" />
                  <label className="flex items-center gap-1.5 text-sm"><input type="checkbox" checked={o.isAvailable} onChange={(e) => updOpt(gi, oi, { isAvailable: e.target.checked })} className="h-4 w-4 accent-mint-700" />Dispo</label>
                  <button type="button" aria-label="Supprimer l'option" onClick={() => updGroup(gi, { options: g.options.filter((_, k) => k !== oi) })} className="h-9 w-9 rounded-lg text-red-800 hover:bg-red-50">×</button>
                </div>
              ))}
              <button type="button" onClick={() => updGroup(gi, { options: [...g.options, { name: "", priceDelta: 0, isAvailable: true }] })} className="w-fit text-sm font-semibold text-mint-800">+ Ajouter une option</button>
            </div>
          </div>
        ))}
      </section>

      <div className="sticky bottom-0 flex justify-end gap-3 rounded-2xl bg-white/90 p-3 backdrop-blur">
        <button disabled={pending || uploading} className="rounded-xl bg-mint-700 px-6 py-3 font-bold text-white hover:bg-mint-800 disabled:opacity-60">{pending ? "Enregistrement…" : "Enregistrer le produit"}</button>
      </div>
    </form>
  );
}

function Check({ name, label, defaultChecked }: { name: string; label: string; defaultChecked: boolean }) {
  return (
    <label className="flex min-h-10 items-center gap-2.5 text-[15px]">
      <input type="checkbox" name={name} defaultChecked={defaultChecked} className="h-5 w-5 accent-mint-700" />
      {label}
    </label>
  );
}

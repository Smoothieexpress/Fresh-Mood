"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useCart } from "./cart/CartProvider";
import { fcfa } from "@/lib/format";

type Opt = { id: string; name: string; priceDelta: number; isAvailable: boolean };
type Group = { id: string; name: string; minSelect: number; maxSelect: number; options: Opt[] };

export function ProductCustomizer(props: {
  product: { id: string; slug: string; name: string; price: number; imageUrl: string | null; categoryTheme: string; isAvailable: boolean };
  groups: Group[];
}) {
  const { product, groups } = props;
  const { add } = useCart();
  const router = useRouter();
  const [selected, setSelected] = useState<Record<string, string[]>>(() => {
    // Présélection : premier choix disponible des groupes obligatoires à choix unique.
    const init: Record<string, string[]> = {};
    for (const g of groups) {
      const first = g.options.find((o) => o.isAvailable);
      init[g.id] = g.minSelect >= 1 && g.maxSelect === 1 && first ? [first.id] : [];
    }
    return init;
  });
  const [qty, setQty] = useState(1);
  const [note, setNote] = useState("");
  const [added, setAdded] = useState(false);

  const toggle = (g: Group, o: Opt) => {
    if (!o.isAvailable) return;
    setSelected((prev) => {
      const cur = prev[g.id] ?? [];
      if (cur.includes(o.id)) return { ...prev, [g.id]: cur.filter((x) => x !== o.id) };
      if (g.maxSelect === 1) return { ...prev, [g.id]: [o.id] };
      if (cur.length >= g.maxSelect) return prev;
      return { ...prev, [g.id]: [...cur, o.id] };
    });
  };

  const chosen = useMemo(
    () => groups.flatMap((g) => g.options.filter((o) => (selected[g.id] ?? []).includes(o.id)).map((o) => ({ g, o }))),
    [groups, selected],
  );
  const unitPrice = product.price + chosen.reduce((s, c) => s + c.o.priceDelta, 0);
  const missing = groups.filter((g) => (selected[g.id]?.length ?? 0) < g.minSelect);

  const addToCart = (goToCart: boolean) => {
    if (missing.length || !product.isAvailable) return;
    add({
      productId: product.id,
      slug: product.slug,
      name: product.name,
      categoryTheme: product.categoryTheme,
      imageUrl: product.imageUrl,
      optionIds: chosen.map((c) => c.o.id),
      optionLabels: chosen.map((c) => c.o.name),
      unitPrice,
      quantity: qty,
      note: note.trim() || undefined,
    });
    if (goToCart) router.push("/panier");
    else {
      setAdded(true);
      setTimeout(() => setAdded(false), 2500);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      {groups.map((g, i) => (
        <fieldset key={g.id} className="flex flex-col gap-3">
          <legend className="mb-3 flex w-full items-baseline justify-between gap-2">
            <span className="font-display text-xl font-bold">
              {groups.length > 1 ? `${i + 1}. ` : ""}
              {g.name}
            </span>
            <span className={`text-xs font-semibold ${(selected[g.id]?.length ?? 0) < g.minSelect ? "text-red-800" : "text-muted"}`}>
              {g.minSelect > 0 ? "Obligatoire · " : "Facultatif · "}
              {g.maxSelect === 1 ? "1 choix" : `jusqu'à ${g.maxSelect}`}
            </span>
          </legend>
          <div className="flex flex-wrap gap-2">
            {g.options.map((o) => {
              const on = (selected[g.id] ?? []).includes(o.id);
              return (
                <button
                  key={o.id}
                  type="button"
                  aria-pressed={on}
                  disabled={!o.isAvailable}
                  onClick={() => toggle(g, o)}
                  className={`min-h-11 rounded-xl px-4 py-2 text-[15px] transition ${
                    !o.isAvailable
                      ? "cursor-not-allowed border border-gray-200 bg-gray-50 text-gray-500 line-through"
                      : on
                        ? "border-2 border-mint-700 bg-mint-100 font-bold"
                        : "border border-mint-200 bg-white hover:border-mint-400"
                  }`}
                >
                  {o.name}
                  {o.priceDelta > 0 && <span className="ml-1.5 text-sm text-muted">+{fcfa(o.priceDelta)}</span>}
                  {!o.isAvailable && <span className="ml-1.5 text-xs no-underline">(épuisé)</span>}
                </button>
              );
            })}
          </div>
        </fieldset>
      ))}

      <div className="flex flex-col gap-2">
        <label htmlFor="note" className="font-semibold">Une précision pour la cuisine ?</label>
        <textarea id="note" value={note} maxLength={300} onChange={(e) => setNote(e.target.value)} placeholder="Ex. : sauce à part, pas de piment…" className="min-h-20 rounded-xl border border-mint-200 p-3 text-base" />
      </div>

      {chosen.length > 0 && (
        <div className="rounded-2xl bg-mint-50 p-4 text-sm">
          <p className="font-bold">Ta composition</p>
          <p className="mt-1 text-muted">{chosen.map((c) => c.o.name).join(" · ")}</p>
        </div>
      )}

      <div className="sticky bottom-0 -mx-4 flex flex-wrap items-center gap-3 border-t border-mint-100 bg-white/95 px-4 py-4 backdrop-blur md:static md:mx-0 md:border-0 md:p-0">
        <div className="flex h-14 items-center gap-1 rounded-2xl border border-mint-200 px-1.5">
          <button type="button" aria-label="Diminuer la quantité" onClick={() => setQty((q) => Math.max(1, q - 1))} className="h-11 w-11 rounded-xl bg-mint-50 text-xl font-bold">−</button>
          <span className="w-8 text-center text-lg font-bold" aria-live="polite">{qty}</span>
          <button type="button" aria-label="Augmenter la quantité" onClick={() => setQty((q) => Math.min(50, q + 1))} className="h-11 w-11 rounded-xl bg-mint-50 text-xl font-bold">+</button>
        </div>
        <button
          type="button"
          onClick={() => addToCart(false)}
          disabled={!product.isAvailable || missing.length > 0}
          className="h-14 flex-1 rounded-2xl bg-mint-700 px-6 text-[17px] font-bold text-white transition hover:bg-mint-800 disabled:cursor-not-allowed disabled:bg-gray-300 disabled:text-gray-600"
        >
          {!product.isAvailable ? "Indisponible" : added ? "Ajouté ✓" : `Ajouter · ${fcfa(unitPrice * qty)}`}
        </button>
        <button
          type="button"
          onClick={() => addToCart(true)}
          disabled={!product.isAvailable || missing.length > 0}
          className="h-14 rounded-2xl border-2 border-ink px-5 font-bold transition hover:bg-ink hover:text-white disabled:opacity-40"
        >
          Commander
        </button>
        {missing.length > 0 && product.isAvailable && (
          <p className="w-full text-sm font-semibold text-red-800" role="status">
            Choisis : {missing.map((g) => g.name).join(", ")}
          </p>
        )}
      </div>
    </div>
  );
}

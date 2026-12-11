"use client";

import Link from "next/link";
import { ProductVisual } from "../ProductVisual";
import { useCart } from "./CartProvider";
import { fcfa } from "@/lib/format";

export function CartView() {
  const { lines, ready, subtotal, setQuantity, remove } = useCart();
  if (!ready) return <div className="h-64 animate-pulse rounded-3xl bg-mint-50" />;
  if (lines.length === 0)
    return (
      <div className="flex flex-col items-center gap-4 rounded-[32px] bg-mint-50 p-12 text-center">
        <p className="font-display text-2xl font-bold">Ton panier est vide</p>
        <p className="text-muted">Un bowl, un smoothie ? Le menu t&apos;attend.</p>
        <Link href="/menu" className="rounded-2xl bg-mint-700 px-6 py-3.5 font-bold text-white hover:bg-mint-800">Voir le menu</Link>
      </div>
    );
  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
      <ul className="flex flex-col gap-3">
        {lines.map((l) => (
          <li key={l.key} className="flex gap-4 rounded-3xl border border-mint-100 bg-white p-3">
            <ProductVisual imageUrl={l.imageUrl} name={l.name} categoryTheme={l.categoryTheme} className="h-24 w-24 shrink-0 rounded-2xl" sizes="96px" />
            <div className="flex min-w-0 flex-1 flex-col gap-1">
              <div className="flex items-start justify-between gap-2">
                <Link href={`/produit/${l.slug}`} className="font-bold hover:underline">{l.name}</Link>
                <span className="font-bold">{fcfa(l.unitPrice * l.quantity)}</span>
              </div>
              {l.optionLabels.length > 0 && <p className="text-sm text-muted">{l.optionLabels.join(" · ")}</p>}
              {l.note && <p className="text-sm italic text-muted">« {l.note} »</p>}
              <div className="mt-auto flex items-center justify-between pt-1">
                <div className="flex items-center gap-1">
                  <button aria-label={`Diminuer ${l.name}`} onClick={() => setQuantity(l.key, l.quantity - 1)} className="h-10 w-10 rounded-xl bg-mint-50 text-lg font-bold">−</button>
                  <span className="w-8 text-center font-bold">{l.quantity}</span>
                  <button aria-label={`Augmenter ${l.name}`} onClick={() => setQuantity(l.key, l.quantity + 1)} className="h-10 w-10 rounded-xl bg-mint-50 text-lg font-bold">+</button>
                </div>
                <div className="flex gap-3 text-sm font-semibold">
                  <Link href={`/produit/${l.slug}`} className="text-mint-800 hover:underline">Modifier</Link>
                  <button onClick={() => remove(l.key)} className="text-red-800 hover:underline">Retirer</button>
                </div>
              </div>
            </div>
          </li>
        ))}
      </ul>
      <aside className="flex h-fit flex-col gap-4 rounded-3xl bg-mint-50 p-6 lg:sticky lg:top-24">
        <div className="flex justify-between text-lg"><span>Sous-total</span><strong>{fcfa(subtotal)}</strong></div>
        <p className="text-sm text-muted">Livraison, code promo et total définitif à l&apos;étape suivante.</p>
        <Link href="/commande" className="flex h-14 items-center justify-center rounded-2xl bg-mint-700 text-[17px] font-bold text-white hover:bg-mint-800">Valider ma commande</Link>
        <Link href="/menu" className="text-center font-semibold text-mint-800 hover:underline">Continuer mes achats</Link>
      </aside>
    </div>
  );
}

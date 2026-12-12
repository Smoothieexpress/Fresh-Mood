import Link from "next/link";
import { FavoriteButton } from "./Favorites";
import { ProductVisual } from "./ProductVisual";
import { theme } from "./Illustration";
import { fcfa } from "@/lib/format";
import type { ProductCardData } from "@/lib/catalog";

export function ProductCard({ product, compact = false }: { product: ProductCardData; compact?: boolean }) {
  const t = theme(product.category.theme);
  const unavailable = !product.isAvailable;
  return (
    <div className="relative">
    <Link
      href={`/produit/${product.slug}`}
      className={`group flex h-full flex-col overflow-hidden rounded-[var(--radius-card)] border border-mint-100 bg-white transition hover:-translate-y-0.5 hover:shadow-lg hover:shadow-mint-900/10 ${unavailable ? "opacity-60" : ""}`}
    >
      <div className="relative">
        <ProductVisual
          imageUrl={product.imageUrl}
          name={product.name}
          categoryTheme={product.category.theme}
          ingredients={product.ingredients}
          className={compact ? "aspect-[4/3]" : "aspect-[5/4]"}
          sizes="(max-width: 640px) 70vw, 25vw"
        />
        <div className="absolute left-3 top-3 flex gap-1.5">
          {product.isNew && <span className="rounded-full bg-grape-500 px-2.5 py-1 text-[11px] font-bold text-white">Nouveau</span>}
          {unavailable && <span className="rounded-full bg-white px-2.5 py-1 text-[11px] font-bold text-red-800">Indisponible</span>}
        </div>
      </div>
      <div className="flex flex-1 flex-col gap-1.5 p-4">
        <span className={`text-[11px] font-bold uppercase tracking-wide ${t.label}`}>{product.category.name}</span>
        <h3 className="text-[17px] font-bold leading-snug">{product.name}</h3>
        {!compact && product.description && <p className="line-clamp-2 text-sm text-muted">{product.description}</p>}
        <div className="mt-auto flex items-center justify-between pt-2">
          <span className="text-[17px] font-extrabold">{fcfa(product.price)}</span>
          <span
            aria-hidden="true"
            className="flex h-9 w-9 items-center justify-center rounded-xl bg-mint-700 text-xl font-bold text-white transition group-hover:bg-mint-800"
          >
            +
          </span>
        </div>
      </div>
    </Link>
    <FavoriteButton productId={product.id} name={product.name} className="absolute right-3 top-3" />
    </div>
  );
}

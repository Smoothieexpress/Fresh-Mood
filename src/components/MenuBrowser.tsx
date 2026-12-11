import Link from "next/link";
import { AutoSubmitSelect } from "./AutoSubmitSelect";
import { FilterToggle } from "./FilterToggle";
import { ProductCard } from "./ProductCard";
import { GOALS, getCategories, getProducts, type ProductFilter } from "@/lib/catalog";

/** Liste filtrable du menu (recherche, gamme, objectif, prix, tri) — rendu serveur, formulaire GET. */
export async function MenuBrowser({ basePath, filter, lockedCategory }: { basePath: string; filter: ProductFilter; lockedCategory?: string }) {
  const [categories, products] = await Promise.all([getCategories(), getProducts(filter)]);
  const params = (patch: Record<string, string | undefined>) => {
    const p = new URLSearchParams();
    const merged = { q: filter.q, objectif: filter.goal, prixMax: filter.maxPrice ? String(filter.maxPrice) : undefined, tri: filter.sort, ...patch };
    for (const [k, v] of Object.entries(merged)) if (v) p.set(k, v);
    const s = p.toString();
    return s ? `?${s}` : "";
  };

  const extra = (filter.maxPrice ? 1 : 0) + (filter.sort && filter.sort !== "popular" ? 1 : 0);
  const hasFilters = !!(filter.q || filter.goal || extra);

  return (
    <div className="flex flex-col gap-6">
      <nav aria-label="Gammes" className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4">
        <Chip href={`/menu${params({})}`} active={!lockedCategory}>Tout</Chip>
        {categories.map((c) => (
          <Chip key={c.id} href={`/gamme/${c.slug}${params({})}`} active={lockedCategory === c.slug}>
            {c.name}
          </Chip>
        ))}
      </nav>

      {/* Objectifs : en un clic, sans menu déroulant */}
      <nav aria-label="Objectifs" className="no-scrollbar -mx-4 -mt-2 flex gap-2 overflow-x-auto px-4">
        {Object.entries(GOALS).map(([k, v]) => {
          const active = filter.goal === k;
          return (
            <Link
              key={k}
              href={`${basePath}${params({ objectif: active ? undefined : k })}`}
              aria-current={active ? "true" : undefined}
              className={`shrink-0 rounded-full px-3.5 py-2 text-sm font-semibold transition ${active ? "bg-mint-700 text-white" : "bg-mint-50 text-mint-900 hover:bg-mint-100"}`}
            >
              {active ? "✓ " : ""}{v}
            </Link>
          );
        })}
      </nav>

      <form action={basePath} className="flex flex-col gap-3 sm:flex-row sm:items-center">
        {filter.goal && <input type="hidden" name="objectif" value={filter.goal} />}
        <div className="flex min-w-0 flex-1 gap-2">
          <label className="sr-only" htmlFor="q">Rechercher</label>
          <input id="q" name="q" type="search" defaultValue={filter.q} placeholder="Rechercher un plat, un smoothie…" className="h-12 min-w-0 flex-1 rounded-xl border border-mint-200 bg-white px-4 text-base" />
          <button className="h-12 shrink-0 rounded-xl bg-ink px-4 font-bold text-white" aria-label="Lancer la recherche">OK</button>
        </div>
        <FilterToggle label={`Prix et tri${extra > 0 ? ` (${extra})` : ""}`}>
            <label className="sr-only" htmlFor="prixMax">Prix maximum</label>
            <AutoSubmitSelect id="prixMax" name="prixMax" defaultValue={filter.maxPrice ? String(filter.maxPrice) : ""} className="h-12 min-w-0 rounded-xl border border-mint-200 bg-white px-3">
              <option value="">Tous les prix</option>
              {[1000, 2000, 3000, 5000, 7500, 10000].map((v) => (
                <option key={v} value={v}>Jusqu&apos;à {v.toLocaleString("fr-FR")} F</option>
              ))}
            </AutoSubmitSelect>
            <label className="sr-only" htmlFor="tri">Trier</label>
            <AutoSubmitSelect id="tri" name="tri" defaultValue={filter.sort ?? "popular"} className="h-12 min-w-0 rounded-xl border border-mint-200 bg-white px-3">
              <option value="popular">Recommandés</option>
              <option value="new">Nouveautés</option>
              <option value="price-asc">Prix croissant</option>
              <option value="price-desc">Prix décroissant</option>
            </AutoSubmitSelect>
        </FilterToggle>
      </form>

      {products.length > 0 && (
        <p className="-mt-2 text-sm text-muted">
          {products.length} produit{products.length > 1 ? "s" : ""}
          {hasFilters && <> · <Link href={basePath} className="font-semibold text-mint-800 underline">Effacer les filtres</Link></>}
        </p>
      )}

      {products.length === 0 ? (
        <div className="rounded-3xl border-2 border-dashed border-mint-200 p-10 text-center">
          <p className="text-lg font-bold">Aucun produit ne correspond.</p>
          <Link href={basePath} className="mt-2 inline-block font-semibold text-mint-800 underline">Effacer les filtres</Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 min-[420px]:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {products.map((p) => (
            <ProductCard key={p.id} product={p} />
          ))}
        </div>
      )}
    </div>
  );
}

function Chip({ href, active, children }: { href: string; active: boolean; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={`shrink-0 rounded-full px-4 py-2.5 text-sm font-bold transition ${active ? "bg-ink text-white" : "border border-mint-200 bg-white hover:bg-mint-50"}`}
    >
      {children}
    </Link>
  );
}

export function parseFilter(sp: Record<string, string | string[] | undefined>): ProductFilter {
  const one = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : undefined);
  const sort = one("tri");
  const max = Number(one("prixMax"));
  return {
    q: one("q")?.slice(0, 60) || undefined,
    goal: one("objectif") || undefined,
    maxPrice: Number.isFinite(max) && max > 0 ? max : undefined,
    sort: sort === "price-asc" || sort === "price-desc" || sort === "new" ? sort : "popular",
  };
}

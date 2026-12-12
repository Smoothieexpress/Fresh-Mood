import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { FavoriteButton } from "@/components/Favorites";
import { ProductCustomizer } from "@/components/ProductCustomizer";
import { ProductVisual } from "@/components/ProductVisual";
import { theme } from "@/components/Illustration";
import { getProductBySlug } from "@/lib/catalog";
import { fcfa } from "@/lib/format";

export async function generateMetadata({ params }: PageProps<"/produit/[slug]">): Promise<Metadata> {
  const p = await getProductBySlug((await params).slug);
  if (!p) return {};
  return {
    title: p.name,
    description: p.description ?? `${p.name} — ${p.category.name} chez Fresh Mood.`,
    openGraph: p.imageUrl ? { images: [p.imageUrl] } : undefined,
  };
}

export default async function ProductPage({ params }: PageProps<"/produit/[slug]">) {
  const product = await getProductBySlug((await params).slug);
  if (!product) notFound();
  const t = theme(product.category.theme);
  const n = product;
  const nutrition = n.nutritionValidated
    ? [
        ["Calories", n.calories, "kcal"],
        ["Protéines", n.proteinG, "g"],
        ["Glucides", n.carbsG, "g"],
        ["Lipides", n.fatG, "g"],
        ["Fibres", n.fiberG, "g"],
      ].filter(([, v]) => v !== null && v !== undefined)
    : [];

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "MenuItem",
    name: product.name,
    description: product.description ?? undefined,
    offers: { "@type": "Offer", price: product.price, priceCurrency: "XOF", availability: product.isAvailable ? "https://schema.org/InStock" : "https://schema.org/OutOfStock" },
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 md:py-10">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <nav aria-label="Fil d'Ariane" className="mb-4 text-sm text-muted">
        <Link href="/menu" className="hover:underline">Menu</Link> ·{" "}
        <Link href={`/gamme/${product.category.slug}`} className="hover:underline">{product.category.name}</Link>
      </nav>
      <div className="grid gap-8 md:grid-cols-2 md:gap-12">
        <div className="relative md:sticky md:top-24 md:self-start">
          <ProductVisual imageUrl={product.imageUrl} name={product.name} categoryTheme={product.category.theme} ingredients={product.ingredients} className="aspect-square rounded-[32px]" sizes="(max-width: 768px) 100vw, 50vw" priority />
          <FavoriteButton productId={product.id} name={product.name} className="absolute right-4 top-4 h-12 w-12" />
        </div>
        <div className="flex flex-col gap-6">
          <div className="flex flex-col gap-3">
            <span className={`text-sm font-bold uppercase tracking-wide ${t.label}`}>{product.category.name}</span>
            <h1 className="text-4xl font-extrabold leading-tight md:text-5xl">{product.name}</h1>
            <p className="text-2xl font-extrabold">{product.optionGroups.length ? "dès " : ""}{fcfa(product.price)}</p>
            {product.description && <p className="text-lg leading-relaxed text-muted">{product.description}</p>}
            <div className="flex flex-wrap gap-2 text-sm">
              {product.portion && <Pill>Portion : {product.portion}</Pill>}
              {product.prepMinutes && <Pill>Prêt en ~{product.prepMinutes} min</Pill>}
              {!product.isAvailable && <span className="rounded-full bg-red-100 px-3 py-1.5 font-bold text-red-900">Indisponible pour le moment</span>}
            </div>
          </div>

          {nutrition.length > 0 && (
            <div>
              <div className="grid grid-cols-5 gap-2 text-center">
                {nutrition.map(([label, v, unit]) => (
                  <div key={label as string} className="rounded-2xl bg-mint-50 px-1 py-3">
                    <div className="font-display text-lg font-bold">{String(v)}<span className="text-xs font-semibold">{unit as string}</span></div>
                    <div className="text-[11px] text-muted">{label as string}</div>
                  </div>
                ))}
              </div>
              <p className="mt-2 text-xs text-muted">Valeurs indicatives pour la recette de base, calculées à partir de la fiche recette. Elles varient selon ta composition.</p>
            </div>
          )}

          <ProductCustomizer
            product={{ id: product.id, slug: product.slug, name: product.name, price: product.price, imageUrl: product.imageUrl, categoryTheme: product.category.theme, isAvailable: product.isAvailable }}
            groups={product.optionGroups.map((g) => ({ id: g.id, name: g.name, minSelect: g.minSelect, maxSelect: g.maxSelect, options: g.options.map((o) => ({ id: o.id, name: o.name, priceDelta: o.priceDelta, isAvailable: o.isAvailable })) }))}
          />

          {(product.ingredients || product.allergens.length > 0) && (
            <div className="flex flex-col gap-3 rounded-3xl border border-mint-100 p-5">
              {product.ingredients && (
                <div>
                  <h2 className="text-lg font-bold">Ingrédients</h2>
                  <p className="mt-1 text-muted">{product.ingredients}</p>
                </div>
              )}
              {product.allergens.length > 0 && (
                <div className="rounded-2xl bg-sun-100 p-3 text-sm">
                  <strong>Allergènes :</strong> {product.allergens.join(", ")}. Une allergie ? Précise-la dans la note pour la cuisine.
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function Pill({ children }: { children: React.ReactNode }) {
  return <span className="rounded-full bg-mint-50 px-3 py-1.5 font-semibold">{children}</span>;
}

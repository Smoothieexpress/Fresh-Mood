import Link from "next/link";
import Image from "next/image";
import { Illustration, theme } from "@/components/Illustration";
import { ProductCard } from "@/components/ProductCard";
import { NewsletterForm } from "@/components/NewsletterForm";
import { getCategories, getPopularProducts } from "@/lib/catalog";
import { getSettings } from "@/lib/settings";
import { CATEGORY_PHOTOS } from "@/lib/brand-photos";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [categories, popular, drinks, fit, settings] = await Promise.all([
    getCategories(),
    getPopularProducts(8),
    getPopularProducts(4, "fresh-drinks"),
    getPopularProducts(4, "fresh-fit"),
    getSettings(),
  ]);

  return (
    <>
      {/* ───── Hero ───── */}
      <section className="relative overflow-hidden bg-cream">
        <div className="absolute -right-32 -top-32 h-[520px] w-[520px] rounded-full bg-sun-300/70 blur-[2px]" aria-hidden="true" />
        <div className="absolute -bottom-40 -left-24 h-[380px] w-[380px] rounded-full bg-mint-200/70" aria-hidden="true" />
        <div className="relative mx-auto grid max-w-6xl items-center gap-10 px-4 pb-14 pt-10 md:grid-cols-2 md:pb-20 md:pt-16">
          <div className="flex flex-col gap-6">
            <span className="w-fit rounded-full bg-white px-3.5 py-1.5 text-[13px] font-bold text-mint-800 shadow-sm">
              Livraison à Cotonou &amp; Abomey-Calavi
            </span>
            <h1 className="text-[44px] font-extrabold leading-[0.98] sm:text-6xl md:text-[68px]">
              Bien manger.
              <br />
              <span className="text-mint-700">Se faire plaisir.</span>
              <br />
              Se sentir bien.
            </h1>
            <p className="max-w-md text-lg leading-relaxed text-muted">
              Des repas savoureux, des boissons naturelles et des menus adaptés à ton quotidien. Commande facilement et fais-toi livrer.
            </p>
            <div className="flex flex-wrap gap-3">
              <Link href="/menu" className="flex h-14 items-center rounded-2xl bg-mint-700 px-7 text-[17px] font-bold text-white shadow-lg shadow-mint-900/20 transition hover:bg-mint-800">
                Commander maintenant
              </Link>
              <Link href="/menu" className="flex h-14 items-center rounded-2xl border-2 border-ink px-7 text-[17px] font-bold transition hover:bg-ink hover:text-white">
                Découvrir le menu
              </Link>
            </div>
          </div>
          <HeroArt />
        </div>
      </section>

      {/* ───── Gammes ───── */}
      <section className="mx-auto max-w-6xl px-4 py-14">
        <SectionTitle kicker="Nos gammes" title="Quatre envies, une seule adresse" />
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {categories.map((c) => {
            const t = theme(c.theme);
            return (
              <Link key={c.id} href={`/gamme/${c.slug}`} className={`group relative flex min-h-[220px] flex-col justify-between overflow-hidden rounded-[28px] p-6 ${t.bg} transition hover:-translate-y-1`}>
                <div className="relative z-10 flex flex-col gap-1.5">
                  <h3 className={`text-2xl font-extrabold ${t.text}`}>{c.name}</h3>
                  {c.tagline && <p className={`max-w-[14rem] text-sm ${t.sub}`}>{c.tagline}</p>}
                </div>
                <span className={`relative z-10 w-fit rounded-full px-3.5 py-1.5 text-sm font-bold ${t.chip}`}>Voir la carte →</span>
                {CATEGORY_PHOTOS[c.slug] ? (
                  <div className="absolute -bottom-8 -right-8 h-44 w-44 overflow-hidden rounded-full ring-4 ring-white/80 transition group-hover:scale-105">
                    <Image src={CATEGORY_PHOTOS[c.slug]} alt="" fill sizes="176px" className="object-cover" />
                  </div>
                ) : (
                  <Illustration kind={t.art} className="absolute -bottom-6 -right-6 h-40 w-40 transition group-hover:rotate-6" />
                )}
              </Link>
            );
          })}
        </div>
      </section>

      {/* ───── Populaires ───── */}
      {popular.length > 0 && (
        <section className="bg-mint-50 py-14">
          <div className="mx-auto max-w-6xl px-4">
            <div className="flex items-end justify-between gap-4">
              <SectionTitle kicker="Les plus commandés" title="Ce que tout le monde adore" />
              <Link href="/menu" className="hidden font-bold text-mint-800 hover:underline sm:block">Tout le menu →</Link>
            </div>
            <ProductRow products={popular} />
          </div>
        </section>
      )}

      {/* ───── Smoothies ───── */}
      <section className="relative overflow-hidden bg-sun-300 py-14">
        <div className="absolute -left-10 top-10 h-40 w-40 rounded-full bg-sun-200" aria-hidden="true" />
        <div className="relative mx-auto max-w-6xl px-4">
          <div className="grid items-center gap-8 md:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
            <div>
              <SectionTitle kicker="Fresh Drinks" title="Du fruit, du fun, du peps !" kickerClass="text-ink" />
              <p className="mt-3 max-w-md text-lg text-ink/80">Smoothies et jus préparés à la commande, avec des fruits frais.</p>
              <Link href="/gamme/fresh-drinks" className="mt-6 inline-flex h-12 items-center rounded-2xl bg-ink px-6 font-bold text-white hover:bg-mint-900">Voir les boissons</Link>
            </div>
            <div className="grid grid-cols-3 gap-3">
              {DRINK_PHOTOS.map((src, i) => (
                <div key={src} className={`relative aspect-[3/4] overflow-hidden rounded-[24px] shadow-lg ring-4 ring-white/70 ${i === 1 ? "translate-y-6" : ""}`}>
                  <Image src={`/images/${src}.webp`} alt="" fill sizes="(min-width: 768px) 200px, 30vw" className="object-cover" />
                </div>
              ))}
            </div>
          </div>
          {drinks.length > 0 && <div className="mt-4"><ProductRow products={drinks} /></div>}
        </div>
      </section>

      {/* ───── Fresh Fit / Balance ───── */}
      <section className="mx-auto grid max-w-6xl gap-5 px-4 py-14 md:grid-cols-2">
        <div className="relative flex min-h-[300px] flex-col justify-end gap-3 overflow-hidden rounded-[32px] bg-ink p-8 text-white">
          <Illustration kind="bowl" className="-mr-6 -mt-6 mb-auto h-36 w-36 self-end opacity-95 md:h-44 md:w-44" />
          <span className="text-sm font-bold uppercase tracking-wide text-sun-300">Fresh Fit</span>
          <h2 className="max-w-sm text-3xl font-extrabold leading-tight">Des repas riches en protéines pour tes entraînements</h2>
          <Link href="/gamme/fresh-fit" className="w-fit rounded-xl bg-sun-300 px-5 py-3 font-bold text-ink hover:bg-sun-200">Voir Fresh Fit</Link>
        </div>
        <div className="relative flex min-h-[300px] flex-col justify-end gap-3 overflow-hidden rounded-[32px] bg-grape-100 p-8">
          <Illustration kind="salad" className="-mr-6 -mt-6 mb-auto h-36 w-36 self-end md:h-44 md:w-44" />
          <span className="text-sm font-bold uppercase tracking-wide text-grape-700">Fresh Balance</span>
          <h2 className="max-w-sm text-3xl font-extrabold leading-tight">Des repas équilibrés, aux portions maîtrisées</h2>
          <Link href="/gamme/fresh-balance" className="w-fit rounded-xl bg-grape-500 px-5 py-3 font-bold text-white hover:bg-grape-700">Voir Fresh Balance</Link>
        </div>
      </section>

      {fit.length > 0 && (
        <section className="mx-auto max-w-6xl px-4 pb-6">
          <SectionTitle kicker="Fresh Fit" title="Nos repas sportifs" />
          <ProductRow products={fit} />
        </section>
      )}

      {/* ───── Programmes ───── */}
      <section className="mx-auto max-w-6xl px-4 py-14">
        <div className="relative overflow-hidden rounded-[32px] bg-mint-700 p-8 text-white md:p-12">
          <div className="absolute -right-20 -top-20 h-72 w-72 rounded-full bg-mint-500" aria-hidden="true" />
          <div className="relative grid gap-6 md:grid-cols-[1.4fr_1fr] md:items-center">
            <div className="flex flex-col gap-3">
              <span className="text-sm font-bold uppercase tracking-wide text-sun-300">Programmes &amp; abonnements</span>
              <h2 className="text-3xl font-extrabold leading-tight md:text-4xl">Tes repas de la semaine, livrés au bureau ou à la maison</h2>
              <p className="max-w-lg text-mint-50">Programme déjeuner, Fresh Fit ou Fresh Balance : choisis la durée, les jours et l&apos;adresse. Les formules arrivent très bientôt.</p>
            </div>
            <div className="flex flex-col gap-3 md:items-end">
              <Link href="/programmes" className="rounded-xl bg-sun-300 px-6 py-3.5 text-center font-bold text-ink hover:bg-sun-200">Découvrir les programmes</Link>
              <Link href="/contact?sujet=entreprise" className="rounded-xl border-2 border-white/70 px-6 py-3 text-center font-bold hover:bg-white/10">Commandes entreprises</Link>
            </div>
          </div>
        </div>
      </section>

      {/* ───── Comment ça marche ───── */}
      <section className="bg-cream py-14">
        <div className="mx-auto max-w-6xl px-4">
          <SectionTitle kicker="Simple comme bonjour" title="Comment ça marche ?" />
          <ol className="mt-8 grid gap-4 md:grid-cols-3">
            {[
              ["Choisis", "Un plat du jour, un bowl à composer, un smoothie… Personnalise selon tes goûts.", "bg-mint-100"],
              ["Paie", "Mobile Money, carte ou à la livraison selon les options proposées.", "bg-sun-100"],
              ["Reçois", "Livraison à domicile ou au bureau, ou retrait. Suis ta commande en direct.", "bg-grape-100"],
            ].map(([title, text, bg], i) => (
              <li key={title} className="flex gap-4 rounded-3xl bg-white p-6">
                <span className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ${bg} font-display text-xl font-extrabold`}>{i + 1}</span>
                <div>
                  <h3 className="text-xl font-bold">{title}</h3>
                  <p className="mt-1 text-muted">{text}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* ───── Pourquoi ───── */}
      <section className="mx-auto max-w-6xl px-4 py-14">
        <SectionTitle kicker="Pourquoi Fresh Mood ?" title="Bon, frais et sans prise de tête" />
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            ["Ingrédients frais", "Des produits choisis et préparés chaque jour."],
            ["Une carte variée", "Cuisine béninoise, africaine et internationale."],
            ["Composition claire", "Ingrédients et allergènes indiqués sur chaque fiche."],
            ["Commande facile", "En ligne, sur WhatsApp, livrée chez toi."],
          ].map(([t, d]) => (
            <div key={t} className="rounded-3xl border border-mint-100 p-6">
              <div className="mb-4 h-2 w-10 rounded-full bg-sun-300" aria-hidden="true" />
              <h3 className="text-lg font-bold">{t}</h3>
              <p className="mt-1 text-sm text-muted">{d}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ───── Instagram + newsletter ───── */}
      <section className="mx-auto grid max-w-6xl gap-5 px-4 pb-16 md:grid-cols-2">
        <div className="flex flex-col justify-between gap-4 rounded-[28px] bg-grape-500 p-8 text-white">
          <div>
            <h2 className="text-2xl font-extrabold">Suis-nous</h2>
            <p className="mt-2 text-grape-100">Les coulisses de la cuisine, les nouveautés et les offres du moment.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            {settings.instagramUrl && <a className="rounded-xl bg-white px-4 py-2.5 font-bold text-grape-700" href={settings.instagramUrl} target="_blank" rel="noopener noreferrer">Instagram</a>}
            {settings.tiktokUrl && <a className="rounded-xl bg-white px-4 py-2.5 font-bold text-grape-700" href={settings.tiktokUrl} target="_blank" rel="noopener noreferrer">TikTok</a>}
            {settings.facebookUrl && <a className="rounded-xl bg-white px-4 py-2.5 font-bold text-grape-700" href={settings.facebookUrl} target="_blank" rel="noopener noreferrer">Facebook</a>}
            {!settings.instagramUrl && !settings.tiktokUrl && !settings.facebookUrl && <span className="text-sm text-grape-100">Nos réseaux arrivent très vite.</span>}
          </div>
        </div>
        <div className="rounded-[28px] bg-mint-50 p-8">
          <h2 className="text-2xl font-extrabold">Reçois nos nouveautés</h2>
          <p className="mt-2 text-muted">Une fois par semaine au maximum. Désinscription à tout moment.</p>
          <NewsletterForm />
        </div>
      </section>
    </>
  );
}

const DRINK_PHOTOS = ["smoothie-fraise-chantilly", "smoothie-coco-cajou", "smoothie-gingembre-citron"];

function SectionTitle({ kicker, title, kickerClass = "text-mint-700" }: { kicker: string; title: string; kickerClass?: string }) {
  return (
    <div>
      <span className={`text-sm font-bold uppercase tracking-wide ${kickerClass}`}>{kicker}</span>
      <h2 className="mt-1 text-3xl font-extrabold md:text-4xl">{title}</h2>
    </div>
  );
}

function ProductRow({ products }: { products: Awaited<ReturnType<typeof getPopularProducts>> }) {
  return (
    <div className="no-scrollbar -mx-4 mt-8 flex snap-x gap-4 overflow-x-auto px-4 pb-2 md:mx-0 md:grid md:grid-cols-4 md:overflow-visible md:px-0">
      {products.map((p) => (
        <div key={p.id} className="w-[70%] shrink-0 snap-start sm:w-[45%] md:w-auto">
          <ProductCard product={p} />
        </div>
      ))}
    </div>
  );
}

function HeroArt() {
  return (
    <div className="relative mx-auto aspect-square w-full max-w-[480px]">
      <div className="absolute inset-[6%] overflow-hidden rounded-[44%_56%_52%_48%/48%_44%_56%_52%] shadow-2xl shadow-mint-900/20 ring-8 ring-white">
        <Image src="/images/smoothie-mangue-trio.webp" alt="Smoothies mangue Fresh Mood" fill priority sizes="(min-width: 768px) 440px, 90vw" className="object-cover" />
      </div>
      <div className="float-slow absolute -right-1 top-[2%] h-[32%] w-[32%] rotate-6 overflow-hidden rounded-[26px] shadow-xl ring-4 ring-white">
        <Image src="/images/smoothie-fraise-ananas.webp" alt="" fill sizes="160px" className="object-cover" />
      </div>
      <div className="absolute -left-1 bottom-[4%] h-[30%] w-[30%] -rotate-6 overflow-hidden rounded-[26px] shadow-xl ring-4 ring-white">
        <Image src="/images/jus-passion-orange.webp" alt="" fill sizes="150px" className="object-cover" />
      </div>
      <div className="absolute bottom-[10%] right-[2%] rounded-2xl bg-ink px-4 py-3 text-white shadow-xl" aria-hidden="true">
        <div className="text-xs text-mint-200">Bowl, smoothie,</div>
        <div className="font-display text-lg font-bold">plat du jour</div>
      </div>
    </div>
  );
}

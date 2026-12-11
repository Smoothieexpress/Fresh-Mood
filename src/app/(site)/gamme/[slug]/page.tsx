import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Illustration, theme } from "@/components/Illustration";
import { MenuBrowser, parseFilter } from "@/components/MenuBrowser";
import { getCategoryBySlug } from "@/lib/catalog";

export async function generateMetadata({ params }: PageProps<"/gamme/[slug]">): Promise<Metadata> {
  const c = await getCategoryBySlug((await params).slug);
  return c ? { title: c.name, description: c.description ?? c.tagline ?? undefined } : {};
}

export default async function CategoryPage({ params, searchParams }: PageProps<"/gamme/[slug]">) {
  const { slug } = await params;
  const category = await getCategoryBySlug(slug);
  if (!category) notFound();
  const t = theme(category.theme);
  const filter = { ...parseFilter(await searchParams), categorySlug: slug };
  return (
    <>
      <section className={`relative overflow-hidden ${t.bg}`}>
        <Illustration kind={t.art} className="absolute -bottom-10 -right-10 h-64 w-64 md:h-80 md:w-80" />
        <div className="relative mx-auto max-w-6xl px-4 py-12 md:py-16">
          <h1 className={`text-5xl font-extrabold md:text-6xl ${t.text}`}>{category.name}</h1>
          {category.tagline && <p className={`mt-3 max-w-xl text-xl font-semibold ${t.sub}`}>{category.tagline}</p>}
          {category.description && <p className={`mt-2 max-w-xl ${t.sub}`}>{category.description}</p>}
        </div>
      </section>
      <div className="mx-auto max-w-6xl px-4 py-8">
        <MenuBrowser basePath={`/gamme/${slug}`} filter={filter} lockedCategory={slug} />
      </div>
    </>
  );
}

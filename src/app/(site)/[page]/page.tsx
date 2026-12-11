import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PAGES } from "@/lib/content";

export const dynamicParams = false;

export function generateStaticParams() {
  return Object.keys(PAGES).map((page) => ({ page }));
}

export async function generateMetadata({ params }: PageProps<"/[page]">): Promise<Metadata> {
  const c = PAGES[(await params).page];
  return c ? { title: c.title, description: c.description } : {};
}

export default async function ContentPageView({ params }: PageProps<"/[page]">) {
  const c = PAGES[(await params).page];
  if (!c) notFound();
  return (
    <article className="mx-auto max-w-3xl px-4 py-12">
      <h1 className="text-4xl font-extrabold md:text-5xl">{c.title}</h1>
      <p className="mt-3 text-xl text-muted">{c.intro}</p>
      {c.draft && <p className="mt-4 rounded-2xl bg-sun-100 p-3 text-sm font-semibold">Version provisoire, en cours de validation.</p>}
      <div className="mt-8 flex flex-col gap-8">
        {c.blocks.map((b, i) => (
          <section key={i} className="flex flex-col gap-2">
            {b.h && <h2 className="text-2xl font-bold">{b.h}</h2>}
            {b.p?.map((t) => <p key={t} className="leading-relaxed text-muted">{t}</p>)}
            {b.list && (
              <ul className="flex flex-col gap-1.5">
                {b.list.map((t) => (
                  <li key={t} className="flex gap-3"><span className="mt-2 h-2 w-2 shrink-0 rounded-full bg-mint-500" aria-hidden="true" /><span>{t}</span></li>
                ))}
              </ul>
            )}
          </section>
        ))}
      </div>
      <div className="mt-12 flex flex-wrap gap-3">
        <Link href="/menu" className="rounded-2xl bg-mint-700 px-6 py-3.5 font-bold text-white hover:bg-mint-800">Voir le menu</Link>
        <Link href="/contact" className="rounded-2xl border-2 border-ink px-6 py-3 font-bold hover:bg-ink hover:text-white">Nous contacter</Link>
      </div>
    </article>
  );
}

import type { Metadata } from "next";
import { MenuBrowser, parseFilter } from "@/components/MenuBrowser";

export const metadata: Metadata = {
  title: "Notre menu",
  description: "Le menu Fresh Mood : plats du jour, cuisine béninoise et internationale, bowls, salades, repas sportifs, smoothies et jus naturels.",
};

export default async function MenuPage({ searchParams }: PageProps<"/menu">) {
  const filter = parseFilter(await searchParams);
  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <h1 className="text-4xl font-extrabold md:text-5xl">Notre menu</h1>
      <p className="mb-6 mt-2 text-lg text-muted">Plats, bowls, salades, smoothies et jus. Tout est préparé à la commande.</p>
      <MenuBrowser basePath="/menu" filter={filter} />
    </div>
  );
}

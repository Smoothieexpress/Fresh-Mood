import type { MetadataRoute } from "next";
import { db } from "@/lib/db";
import { PAGES } from "@/lib/content";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
  const [cats, products] = await Promise.all([
    db.category.findMany({ where: { isActive: true }, select: { slug: true } }),
    db.product.findMany({ where: { isArchived: false }, select: { slug: true, updatedAt: true } }),
  ]);
  return [
    { url: `${base}/`, changeFrequency: "daily", priority: 1 },
    { url: `${base}/menu`, changeFrequency: "daily", priority: 0.9 },
    { url: `${base}/livraison` },
    { url: `${base}/contact` },
    ...Object.keys(PAGES).map((p) => ({ url: `${base}/${p}` })),
    ...cats.map((c) => ({ url: `${base}/gamme/${c.slug}`, priority: 0.8 })),
    ...products.map((p) => ({ url: `${base}/produit/${p.slug}`, lastModified: p.updatedAt, priority: 0.7 })),
  ];
}

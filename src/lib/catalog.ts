import "server-only";
import { db } from "./db";
import type { Prisma } from "@/generated/prisma/client";

export const GOALS: Record<string, string> = {
  proteine: "Riche en protéines",
  energie: "Énergie",
  equilibre: "Équilibre",
  leger: "Léger",
  fibres: "Riche en fibres",
  vegetarien: "Végétarien",
};

const visible = { isArchived: false, category: { isActive: true } } satisfies Prisma.ProductWhereInput;
const cardInclude = { category: { select: { slug: true, name: true, theme: true } } } satisfies Prisma.ProductInclude;

export type ProductCardData = Prisma.ProductGetPayload<{ include: typeof cardInclude }>;

export async function getCategories() {
  return db.category.findMany({ where: { isActive: true }, orderBy: { position: "asc" } });
}

export async function getCategoryBySlug(slug: string) {
  return db.category.findFirst({ where: { slug, isActive: true } });
}

export type ProductFilter = {
  categorySlug?: string;
  q?: string;
  goal?: string;
  maxPrice?: number;
  sort?: "popular" | "price-asc" | "price-desc" | "new";
};

export async function getProducts(f: ProductFilter = {}) {
  const where: Prisma.ProductWhereInput = { ...visible };
  if (f.categorySlug) where.category = { slug: f.categorySlug, isActive: true };
  if (f.q) {
    where.OR = [
      { name: { contains: f.q, mode: "insensitive" } },
      { description: { contains: f.q, mode: "insensitive" } },
      { ingredients: { contains: f.q, mode: "insensitive" } },
    ];
  }
  if (f.goal && f.goal in GOALS) where.goals = { has: f.goal };
  if (f.maxPrice && f.maxPrice > 0) where.price = { lte: f.maxPrice };

  const orderBy: Prisma.ProductOrderByWithRelationInput[] =
    f.sort === "price-asc"
      ? [{ price: "asc" }]
      : f.sort === "price-desc"
        ? [{ price: "desc" }]
        : f.sort === "new"
          ? [{ isNew: "desc" }, { createdAt: "desc" }]
          : [{ isAvailable: "desc" }, { isFeatured: "desc" }, { position: "asc" }, { name: "asc" }];
  return db.product.findMany({ where, include: cardInclude, orderBy, take: 200 });
}

/** Les plus commandés (ventes réelles sur 60 jours) ; à défaut, les produits mis en avant. */
export async function getPopularProducts(limit = 8, categorySlug?: string) {
  const since = new Date(Date.now() - 60 * 86400_000);
  const grouped = await db.orderItem.groupBy({
    by: ["productId"],
    where: { productId: { not: null }, order: { createdAt: { gte: since }, status: { notIn: ["CANCELLED", "REFUNDED"] } } },
    _sum: { quantity: true },
    orderBy: { _sum: { quantity: "desc" } },
    take: 40,
  });
  const ids = grouped.map((g) => g.productId!).filter(Boolean);
  const where: Prisma.ProductWhereInput = { ...visible, isAvailable: true };
  if (categorySlug) where.category = { slug: categorySlug, isActive: true };
  const sold = ids.length ? await db.product.findMany({ where: { ...where, id: { in: ids } }, include: cardInclude }) : [];
  sold.sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id));
  if (sold.length >= limit) return sold.slice(0, limit);
  const rest = await db.product.findMany({
    where: { ...where, id: { notIn: sold.map((p) => p.id) } },
    include: cardInclude,
    orderBy: [{ isFeatured: "desc" }, { position: "asc" }],
    take: limit - sold.length,
  });
  return [...sold, ...rest];
}

export async function getProductBySlug(slug: string) {
  return db.product.findFirst({
    where: { slug, ...visible },
    include: {
      category: true,
      optionGroups: { orderBy: { position: "asc" }, include: { options: { orderBy: { position: "asc" } } } },
    },
  });
}

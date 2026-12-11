import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";

export const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }) });

export type Group = { name: string; min: number; max: number; options: [string, number][] };

/** Crée le produit s'il n'existe pas encore (même slug) ; ne modifie jamais un produit existant. */
export async function upsertProduct(categoryId: string, position: number, data: {
  slug: string; name: string; price: number; description: string; ingredients: string; portion?: string;
  allergens: string[]; goals: string[]; imageUrl?: string; isFeatured?: boolean;
  groups: Group[];
}) {
  if (await db.product.findUnique({ where: { slug: data.slug } })) {
    console.log(`= ${data.name} existe déjà, inchangé`);
    return;
  }
  const { groups, ...rest } = data;
  await db.product.create({
    data: {
      ...rest, categoryId, position, prepMinutes: 5,
      optionGroups: {
        create: groups.map((g, gi) => ({
          name: g.name, position: gi, minSelect: g.min, maxSelect: g.max,
          options: { create: g.options.map(([name, priceDelta], oi) => ({ name, priceDelta, position: oi })) },
        })),
      },
    },
  });
  console.log(`+ ${data.name} · ${data.price} F`);
}


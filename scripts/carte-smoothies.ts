/**
 * Ajoute la carte des smoothies (gamme Fresh Drinks) : 18 recettes + « Compose ton smoothie ».
 * Prix repris des règles de l'ancien site Fresh Mood : taille + base + fruits au-delà de 3 + suppléments.
 * Ne touche jamais un produit qui existe déjà (même slug) : on peut le relancer sans risque.
 *
 *   npx tsx scripts/carte-smoothies.ts
 */
import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";

const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }) });

const SMALL = 1500;
const BASE: Record<string, number> = { eau: 0, lait: 300, yaourt: 500, "lait de coco": 300 };
const SUP: Record<string, number> = { miel: 500, gingembre: 300, chia: 500, "whey (protéine)": 600, spiruline: 600, "beurre de cacahuète": 400, avoine: 300 };
const FRUITS = ["Banane", "Mangue", "Ananas", "Papaye", "Noix de coco", "Goyave", "Fruit de la passion", "Corossol", "Pastèque", "Melon", "Citron", "Orange", "Fraise", "Kiwi", "Pomme", "Poire"];

const TAILLE = { name: "Taille", min: 1, max: 1, options: [["Petit · 300 ml", 0], ["Moyen · 500 ml", 500], ["Grand · 700 ml", 1000]] as [string, number][] };
const BOOSTERS = { name: "Booster (facultatif)", min: 0, max: 3, options: Object.entries(SUP).map(([k, v]) => [cap(k), v]) as [string, number][] };

type R = { name: string; base: string; fruits: string[]; sups?: string[]; family: "fruite" | "cremeux" | "bienetre" | "fit"; season?: boolean; image?: string; featured?: boolean };

const RECIPES: R[] = [
  { family: "fruite", name: "Tropical", base: "eau", fruits: ["mangue", "ananas", "banane"], image: "/images/smoothie-banane-ananas.webp", featured: true },
  { family: "fruite", name: "Mangue-Passion", base: "eau", fruits: ["mangue", "fruit de la passion", "orange"], image: "/images/jus-passion-orange.webp", featured: true },
  { family: "fruite", name: "Papaye Sunrise", base: "eau", fruits: ["papaye", "orange", "citron"] },
  { family: "fruite", name: "Goyave-Ananas", base: "eau", fruits: ["goyave", "ananas", "citron"] },
  { family: "fruite", name: "Pastèque fraîcheur", base: "eau", fruits: ["pastèque", "melon", "citron"], season: true },
  { family: "fruite", name: "Fraise-Banane", base: "lait", fruits: ["fraise", "banane", "pomme"], season: true, image: "/images/smoothie-fraise-ananas.webp" },
  { family: "cremeux", name: "Coco Loco", base: "lait de coco", fruits: ["ananas", "noix de coco", "banane"], image: "/images/smoothie-coco-cajou.webp" },
  { family: "cremeux", name: "Corossol crème", base: "lait", fruits: ["corossol", "banane", "noix de coco"], season: true },
  { family: "cremeux", name: "Mangue lassi", base: "yaourt", fruits: ["mangue", "banane"], sups: ["miel"], image: "/images/smoothie-mangue-trio.webp", featured: true },
  { family: "cremeux", name: "Peanut Power", base: "lait", fruits: ["banane"], sups: ["avoine", "beurre de cacahuète"] },
  { family: "bienetre", name: "Énergie Boost", base: "eau", fruits: ["mangue", "banane"], sups: ["gingembre", "miel"] },
  { family: "bienetre", name: "Detox Morning", base: "eau", fruits: ["ananas", "citron", "pomme"], sups: ["gingembre"], image: "/images/smoothie-gingembre-citron.webp" },
  { family: "bienetre", name: "Immunité", base: "eau", fruits: ["orange", "citron", "ananas"], sups: ["gingembre", "miel"] },
  { family: "bienetre", name: "Glow", base: "eau", fruits: ["papaye", "mangue", "orange"], sups: ["chia"] },
  { family: "bienetre", name: "Green Power", base: "eau", fruits: ["ananas", "pomme", "kiwi"], sups: ["spiruline"], season: true },
  { family: "fit", name: "Protein Banana", base: "lait", fruits: ["banane"], sups: ["whey (protéine)", "avoine", "beurre de cacahuète"] },
  { family: "fit", name: "Post-training Mangue", base: "yaourt", fruits: ["mangue", "banane"], sups: ["whey (protéine)"] },
  { family: "fit", name: "Morning Power", base: "lait", fruits: ["banane", "mangue"], sups: ["avoine", "gingembre", "miel"] },
];

const FAMILY_LABEL = { fruite: "Fruité", cremeux: "Crémeux", bienetre: "Bien-être", fit: "Fit" };

function cap(s: string) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}
function slugify(s: string) {
  return s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}
function priceOf(r: R) {
  return SMALL + BASE[r.base] + Math.max(0, r.fruits.length - 3) * 500 + (r.sups ?? []).reduce((a, s) => a + SUP[s], 0);
}
function allergensOf(r: R) {
  const a = new Set<string>();
  if (["lait", "yaourt"].includes(r.base) || r.sups?.includes("whey (protéine)")) a.add("lait");
  if (r.sups?.includes("beurre de cacahuète")) a.add("arachide");
  return [...a];
}
function goalsOf(r: R) {
  const g = new Set<string>(["vegetarien"]);
  if (r.family === "fit") g.add("proteine");
  if (r.family === "fruite" && r.base === "eau") g.add("leger");
  if (r.family === "bienetre" || r.sups?.some((s) => s === "gingembre" || s === "avoine")) g.add("energie");
  if (r.sups?.some((s) => s === "avoine" || s === "chia")) g.add("fibres");
  return [...g];
}

async function upsertProduct(categoryId: string, position: number, data: {
  slug: string; name: string; price: number; description: string; ingredients: string; portion?: string;
  allergens: string[]; goals: string[]; imageUrl?: string; isFeatured?: boolean;
  groups: { name: string; min: number; max: number; options: [string, number][] }[];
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

async function main() {
  const cat = await db.category.findUnique({ where: { slug: "fresh-drinks" } });
  if (!cat) throw new Error("Gamme fresh-drinks introuvable : lancer d'abord le seed.");

  await upsertProduct(cat.id, 0, {
    slug: "compose-ton-smoothie",
    name: "Compose ton smoothie",
    price: SMALL,
    portion: "300 à 700 ml",
    description: "Choisis ta taille, ta base, 3 fruits inclus, puis ajoute des fruits ou des boosters.",
    ingredients: "Fruits frais au choix, base au choix",
    allergens: [],
    goals: ["vegetarien"],
    imageUrl: "/images/smoothie-fraise-chantilly.webp",
    isFeatured: true,
    groups: [
      TAILLE,
      { name: "Base (jusqu'à 3)", min: 1, max: 3, options: Object.entries(BASE).map(([k, v]) => [cap(k), v]) },
      { name: "Fruits (3 inclus)", min: 1, max: 3, options: FRUITS.map((f) => [f, 0]) },
      { name: "Fruits en plus (+500 F)", min: 0, max: 5, options: FRUITS.map((f) => [f, 500]) },
      { name: "Boosters", min: 0, max: 7, options: BOOSTERS.options },
    ],
  });

  for (const [i, r] of RECIPES.entries()) {
    const parts = [...r.fruits, ...(r.sups ?? [])];
    await upsertProduct(cat.id, i + 1, {
      slug: `smoothie-${slugify(r.name)}`,
      name: r.name,
      price: priceOf(r),
      portion: "300 ml (petit)",
      description: `${FAMILY_LABEL[r.family]} · ${cap(parts.join(", "))}, base ${r.base}.${r.season ? " Selon la saison." : ""}`,
      ingredients: `${cap(parts.join(", "))}, ${r.base}`,
      allergens: allergensOf(r),
      goals: goalsOf(r),
      imageUrl: r.image,
      isFeatured: r.featured,
      groups: [TAILLE, BOOSTERS],
    });
  }
}

main().finally(() => db.$disconnect());

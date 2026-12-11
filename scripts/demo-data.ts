/**
 * DONNÉES DE DÉMONSTRATION — pour tester le site uniquement.
 * Produits, prix et zones ci-dessous sont des EXEMPLES, pas la carte validée.
 * Tous les produits ont un slug commençant par « exemple- » et les zones contiennent « (exemple) ».
 *   Ajouter :  npm run demo:add
 *   Retirer :  npm run demo:remove
 */
import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";

const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }) });

type G = { name: string; min: number; max: number; options: [string, number][] };
type P = { cat: string; slug: string; name: string; price: number; description: string; goals?: string[]; featured?: boolean; groups?: G[]; allergens?: string[]; ingredients?: string; image?: string };

const PRODUCTS: P[] = [
  { cat: "fresh-food", slug: "exemple-riz-poulet-braise", name: "Riz au poulet braisé", price: 2500, featured: true, description: "Exemple de plat du quotidien : riz parfumé, poulet braisé, sauce maison.", ingredients: "Riz, poulet, tomate, oignon, épices", groups: [{ name: "Accompagnement", min: 1, max: 1, options: [["Riz blanc", 0], ["Riz au gras", 200], ["Attiéké", 0]] }] },
  { cat: "fresh-food", slug: "exemple-poisson-braise", name: "Poisson braisé et alloco", price: 3000, description: "Exemple : poisson braisé, alloco et piment à part.", ingredients: "Poisson, banane plantain, oignon", allergens: ["poisson"] },
  { cat: "fresh-food", slug: "exemple-wrap-poulet", name: "Wrap poulet croquant", price: 2000, description: "Exemple : galette, poulet, crudités et sauce yaourt.", allergens: ["gluten", "lait"] },
  { cat: "fresh-fit", slug: "exemple-bowl-proteine", name: "Bowl protéiné à composer", price: 3000, featured: true, goals: ["proteine", "energie"], description: "Exemple : compose ton bowl en 5 étapes.", groups: [
    { name: "Base", min: 1, max: 1, options: [["Riz", 0], ["Attiéké", 0], ["Salade", 0]] },
    { name: "Protéine", min: 1, max: 1, options: [["Poulet grillé", 0], ["Poisson", 500], ["Œufs", 0]] },
    { name: "Légumes", min: 0, max: 3, options: [["Carotte", 0], ["Concombre", 0], ["Avocat", 300]] },
    { name: "Sauce", min: 0, max: 1, options: [["Sauce maison", 0], ["Sauce yaourt", 0]] },
    { name: "Suppléments", min: 0, max: 2, options: [["Œuf en plus", 300], ["Double protéine", 1000]] },
  ] },
  { cat: "fresh-fit", slug: "exemple-poulet-riz-legumes", name: "Poulet, riz et légumes", price: 2800, goals: ["proteine"], description: "Exemple de repas sportif simple." },
  { cat: "fresh-balance", slug: "exemple-salade-complete", name: "Salade complète", price: 2500, goals: ["equilibre", "fibres", "leger"], description: "Exemple : crudités, œuf, avocat, vinaigrette légère.", allergens: ["œuf"] },
  { cat: "fresh-balance", slug: "exemple-bowl-equilibre", name: "Bowl équilibre", price: 2700, goals: ["equilibre"], description: "Exemple : légumes, céréales et protéine maigre." },
  { cat: "fresh-drinks", slug: "exemple-smoothie-mangue", name: "Smoothie mangue-ananas", price: 1000, image: "/images/smoothie-mangue-trio.webp", featured: true, goals: ["energie"], description: "Exemple : mangue, ananas, citron vert.", groups: [{ name: "Taille", min: 1, max: 1, options: [["Petit", 0], ["Moyen", 300], ["Grand", 600]] }, { name: "Supplément", min: 0, max: 2, options: [["Avoine", 200], ["Gingembre", 100]] }] },
  { cat: "fresh-drinks", slug: "exemple-smoothie-banane-avoine", name: "Smoothie banane-avoine", price: 1200, image: "/images/smoothie-banane-ananas.webp", goals: ["energie", "proteine"], description: "Exemple : banane, avoine, lait.", allergens: ["lait", "gluten"] },
  { cat: "fresh-drinks", slug: "exemple-jus-bissap", name: "Jus de bissap", price: 700, description: "Exemple : jus naturel d'hibiscus." },
];

async function add() {
  const cats = Object.fromEntries((await db.category.findMany()).map((c) => [c.slug, c.id]));
  for (const [i, p] of PRODUCTS.entries()) {
    await db.product.deleteMany({ where: { slug: p.slug } });
    await db.product.create({
      data: {
        slug: p.slug, name: p.name, price: p.price, description: p.description, categoryId: cats[p.cat], position: i,
        goals: p.goals ?? [], allergens: p.allergens ?? [], ingredients: p.ingredients, imageUrl: p.image, isFeatured: !!p.featured, isNew: i % 4 === 0,
        optionGroups: { create: (p.groups ?? []).map((g, gi) => ({ name: g.name, position: gi, minSelect: g.min, maxSelect: g.max, options: { create: g.options.map(([name, priceDelta], oi) => ({ name, priceDelta, position: oi })) } })) },
      },
    });
  }
  for (const z of [["Cotonou centre (exemple)", "Cotonou", 1000, 2000], ["Fidjrossè (exemple)", "Cotonou", 1000, 2000], ["Abomey-Calavi (exemple)", "Abomey-Calavi", 1500, 3000]] as const) {
    if (!(await db.deliveryZone.findFirst({ where: { name: z[0] } }))) await db.deliveryZone.create({ data: { name: z[0], city: z[1], fee: z[2], minOrder: z[3] } });
  }
  await db.promoCode.upsert({ where: { code: "EXEMPLE10" }, update: {}, create: { code: "EXEMPLE10", type: "PERCENT", value: 10 } });
  console.log(`Démo ajoutée : ${PRODUCTS.length} produits, 3 zones, code EXEMPLE10.`);
}

async function remove() {
  const p = await db.product.deleteMany({ where: { slug: { startsWith: "exemple-" } } });
  const z = await db.deliveryZone.deleteMany({ where: { name: { contains: "(exemple)" } } });
  await db.promoCode.deleteMany({ where: { code: "EXEMPLE10" } });
  console.log(`Démo retirée : ${p.count} produits, ${z.count} zones.`);
}

(process.argv[2] === "remove" ? remove() : add()).finally(() => db.$disconnect());

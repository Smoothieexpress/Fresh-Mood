/**
 * Ajoute les cartes Fresh Food, Fresh Fit et Fresh Balance (+ milkshakes dans Fresh Drinks).
 * Les prix sont des PROPOSITIONS de départ, à ajuster par le fondateur dans l'admin.
 * Ne touche jamais un produit qui existe déjà (même slug).
 *
 *   npx tsx scripts/carte-plats.ts
 */
import { db, upsertProduct, type Group } from "./lib-carte";

type Dish = {
  name: string; price: number; ing: string[]; desc?: string; portion?: string;
  allergens?: string[]; goals?: string[]; featured?: boolean; groups?: Group[]; slug?: string;
};

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const slugify = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

const SAUCES: Group = { name: "Sauce", min: 1, max: 1, options: [["Sauce maison", 0], ["Sauce blanche", 0], ["Fromagère", 0], ["Barbecue", 0], ["Ketchup-mayo", 0], ["Piment à part", 0]] };
const FRITES_EXTRAS: Group = { name: "Extras", min: 0, max: 3, options: [["Œuf au plat", 300], ["Fromage en plus", 500], ["Frites de patate douce", 500]] };
const FIT_EXTRAS: Group = { name: "Extras", min: 0, max: 2, options: [["Double protéine", 1500], ["Œuf dur", 300]] };
const BOWL_SAUCES: Group = { name: "Sauce", min: 1, max: 1, options: [["Arachide légère", 0], ["Yassa (citron-oignon)", 0], ["Citron", 0], ["Yaourt aux herbes", 0], ["Piment à part", 0]] };

const FOOD: Dish[] = [
  { name: "Bowl Classique", price: 3000, ing: ["frites", "jambon", "fromage"], allergens: ["lait"], groups: [SAUCES, FRITES_EXTRAS] },
  { name: "Bowl Poulet", price: 3500, ing: ["frites", "poulet", "fromage"], allergens: ["lait"], groups: [SAUCES, FRITES_EXTRAS] },
  { name: "Bowl Signature", price: 4500, ing: ["frites", "viande hachée", "jambon", "fromage", "œuf au plat", "sauce du chef"], allergens: ["lait", "œuf"], featured: true, groups: [FRITES_EXTRAS] },
  { name: "Bowl Patate douce", price: 3500, ing: ["frites de patate douce", "poulet grillé", "crudités", "sauce yaourt"], allergens: ["lait"], goals: ["leger"] },
  {
    name: "Compose ton bowl de frites", slug: "compose-ton-bowl-de-frites", price: 2500, ing: ["frites", "1 protéine", "1 sauce au choix"],
    desc: "Frites, 1 protéine et 1 sauce inclus. Ajoute fromage, garnitures ou une 2e protéine.", allergens: ["lait"],
    groups: [
      { name: "Frites", min: 1, max: 1, options: [["Classiques", 0], ["Patate douce", 500]] },
      { name: "Protéine", min: 1, max: 1, options: [["Jambon", 0], ["Poulet", 0], ["Viande hachée", 0], ["Thon", 0]] },
      { name: "2e protéine (facultatif)", min: 0, max: 1, options: [["Jambon", 1000], ["Poulet", 1000], ["Viande hachée", 1000], ["Thon", 1000]] },
      { name: "Fromage et œuf", min: 0, max: 3, options: [["Fromage fondu", 500], ["Mozzarella", 500], ["Œuf au plat", 300]] },
      SAUCES,
      { name: "Garnitures", min: 0, max: 4, options: [["Oignons", 200], ["Maïs", 200], ["Poivrons", 200], ["Olives", 200]] },
    ],
  },
  { name: "Crispy Bowl", price: 4000, ing: ["riz", "poulet croustillant à l'air fryer", "crudités", "sauce du chef"], allergens: ["gluten"], featured: true },
  { name: "Coquillettes jambon-fromage", price: 2500, ing: ["coquillettes", "jambon", "fromage"], allergens: ["gluten", "lait"] },
  { name: "Coquillettes Signature", price: 4000, ing: ["coquillettes", "viande hachée", "jambon", "fromage", "poulet"], allergens: ["gluten", "lait"] },
  { name: "Coquillettes poulet-crème", price: 3000, ing: ["coquillettes", "poulet", "crème", "fromage"], allergens: ["gluten", "lait"] },
  { name: "Panini poulet-fromage", price: 2500, ing: ["pain panini", "poulet", "fromage", "tomate"], allergens: ["gluten", "lait"] },
  { name: "Panini jambon-fromage", price: 2500, ing: ["pain panini", "jambon", "fromage", "tomate"], allergens: ["gluten", "lait"] },
  { name: "Croque-monsieur", price: 2500, ing: ["pain de mie", "jambon", "fromage", "béchamel"], allergens: ["gluten", "lait"] },
  { name: "Club sandwich", price: 2500, ing: ["pain de mie", "poulet", "œuf", "crudités", "tomate"], allergens: ["gluten", "œuf"] },
  { name: "Wrap poulet", price: 2500, ing: ["galette", "poulet croustillant", "crudités", "sauce blanche"], allergens: ["gluten", "lait"] },
  { name: "Omelette nature", price: 1000, ing: ["œufs", "oignon", "tomate"], allergens: ["œuf"], goals: ["vegetarien", "proteine"] },
  { name: "Omelette jambon-fromage", price: 2000, ing: ["œufs", "jambon", "fromage"], allergens: ["œuf", "lait"], goals: ["proteine"] },
  { name: "Crêpe Nutella", price: 2000, ing: ["crêpe", "Nutella"], allergens: ["gluten", "lait", "œuf", "fruits à coque"], goals: ["vegetarien"] },
  { name: "Crêpe fruits frais", price: 2000, ing: ["crêpe", "fruits frais de saison", "mangue"], allergens: ["gluten", "lait", "œuf"], goals: ["vegetarien"] },
  { name: "Pancakes Nutella", price: 2500, ing: ["pancakes", "Nutella"], allergens: ["gluten", "lait", "œuf", "fruits à coque"], goals: ["vegetarien"] },
  { name: "Pancakes fruits frais", price: 2500, ing: ["pancakes", "fruits frais de saison", "fraise"], allergens: ["gluten", "lait", "œuf"], goals: ["vegetarien"] },
  {
    name: "Formule petit-déj", price: 3000, ing: ["1 crêpe ou omelette", "1 petit smoothie"],
    desc: "Une crêpe ou une omelette, avec un petit smoothie (300 ml).", allergens: ["gluten", "lait", "œuf"],
    groups: [
      { name: "Ton plat", min: 1, max: 1, options: [["Crêpe Nutella", 0], ["Crêpe fruits frais", 0], ["Omelette nature", 0]] },
      { name: "Ton smoothie (300 ml)", min: 1, max: 1, options: [["Tropical", 0], ["Mangue-Passion", 0], ["Papaye Sunrise", 0], ["Goyave-Ananas", 0]] },
    ],
  },
];

const MILKSHAKES: Dish[] = [
  { name: "Milkshake chocolat", price: 2000, ing: ["chocolat", "lait", "crème glacée"], allergens: ["lait"] },
  { name: "Milkshake fraise", price: 2500, ing: ["fraise", "lait", "crème glacée"], allergens: ["lait"], desc: "Fraise, lait, crème glacée. Selon la saison." },
  { name: "Milkshake Oreo", price: 2500, ing: ["biscuits Oreo", "lait", "crème glacée"], allergens: ["lait", "gluten"] },
];

const FIT: Dish[] = [
  { name: "Poulet, igname et légumes", price: 3500, ing: ["poulet grillé", "igname vapeur", "haricots verts", "carotte"], featured: true, groups: [FIT_EXTRAS] },
  { name: "Poisson et patate douce", price: 4000, ing: ["poisson grillé", "patate douce rôtie", "haricots verts", "citron"], allergens: ["poisson"], groups: [FIT_EXTRAS] },
  { name: "Crevettes sautées", price: 4500, ing: ["crevettes", "riz", "légumes croquants", "carotte"], allergens: ["crustacés"], groups: [FIT_EXTRAS] },
  { name: "Bowl prise de masse", price: 3500, ing: ["viande hachée", "riz", "haricots niébé", "légumes"], goals: ["energie", "fibres"], groups: [FIT_EXTRAS] },
  { name: "Omelette sportive", price: 3000, ing: ["œufs", "avocat", "patate douce", "tomate"], allergens: ["œuf"], goals: ["vegetarien"], groups: [FIT_EXTRAS] },
  { name: "Pâtes complètes au poulet", price: 3500, ing: ["pâtes complètes", "poulet", "sauce tomate maison"], allergens: ["gluten"], goals: ["fibres"], groups: [FIT_EXTRAS] },
  {
    name: "Compose ton bowl Fit", slug: "compose-ton-bowl-fit", price: 3000, ing: ["1 base", "1 protéine", "3 légumes", "1 sauce"],
    desc: "1 base, 1 protéine, jusqu'à 3 légumes et 1 sauce inclus.",
    groups: [
      { name: "Base", min: 1, max: 1, options: [["Riz", 0], ["Igname", 0], ["Patate douce", 0], ["Attiéké", 0], ["Fonio", 0]] },
      { name: "Protéine", min: 1, max: 1, options: [["Poulet grillé", 0], ["Œufs", 0], ["Fromage de soja", 0], ["Poisson", 500], ["Crevettes", 1000]] },
      { name: "Légumes (jusqu'à 3)", min: 0, max: 3, options: [["Carotte", 0], ["Concombre", 0], ["Chou", 0], ["Tomate", 0], ["Haricots verts", 0]] },
      BOWL_SAUCES,
      { name: "Extras", min: 0, max: 3, options: [["Avocat", 500], ["Double protéine", 1500], ["Œuf dur", 300]] },
    ],
  },
];

const BALANCE: Dish[] = [
  { name: "Salade complète", price: 3000, ing: ["salade", "œuf", "avocat", "poulet grillé", "tomate", "vinaigrette citron"], allergens: ["œuf"], featured: true },
  { name: "Salade de fonio", price: 2500, ing: ["fonio", "légumes croquants", "pois chiches", "concombre"], goals: ["vegetarien", "fibres"] },
  { name: "Bowl veggie", price: 2500, ing: ["haricots niébé", "patate douce rôtie", "fromage de soja grillé", "légumes"], allergens: ["soja"], goals: ["vegetarien", "fibres", "proteine"] },
  { name: "Bowl poisson-mangue", price: 3500, ing: ["riz", "poisson mariné", "mangue", "concombre", "carotte"], allergens: ["poisson"] },
  { name: "Salade avocat-crevettes", price: 4000, ing: ["avocat", "crevettes", "tomate", "concombre", "citron"], allergens: ["crustacés"], goals: ["proteine"] },
  { name: "Papillote de poisson", price: 4000, ing: ["poisson", "légumes vapeur", "fonio", "citron"], allergens: ["poisson"] },
  { name: "Poulet citron et légumes rôtis", price: 3500, ing: ["poulet", "légumes rôtis", "citron"], goals: ["proteine"] },
  { name: "Soupe de poisson légère", price: 3000, ing: ["bouillon", "poisson", "légumes", "piment à part"], allergens: ["poisson"] },
];

async function addAll(categorySlug: string, dishes: Dish[], extraGoals: string[], startAt = 0) {
  const cat = await db.category.findUnique({ where: { slug: categorySlug } });
  if (!cat) throw new Error(`Gamme ${categorySlug} introuvable : lancer d'abord le seed.`);
  for (const [i, d] of dishes.entries()) {
    const ingredients = cap(d.ing.join(", "));
    await upsertProduct(cat.id, startAt + i, {
      slug: d.slug ?? slugify(d.name),
      name: d.name,
      price: d.price,
      description: d.desc ?? `${ingredients}.`,
      ingredients,
      portion: d.portion,
      allergens: d.allergens ?? [],
      goals: [...new Set([...extraGoals, ...(d.goals ?? [])])],
      isFeatured: d.featured,
      groups: d.groups ?? [],
    });
  }
}

async function main() {
  await addAll("fresh-food", FOOD, []);
  await addAll("fresh-drinks", MILKSHAKES, ["vegetarien"], 30);
  await addAll("fresh-fit", FIT, ["proteine"]);
  await addAll("fresh-balance", BALANCE, ["equilibre", "leger"]);
}

main().finally(() => db.$disconnect());

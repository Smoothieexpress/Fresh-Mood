/**
 * Données de base (sans données inventées) :
 *  - les 4 gammes Fresh Mood ;
 *  - le compte super administrateur (numéro et mot de passe fournis par variables d'environnement) ;
 *  - les réglages par défaut.
 * Usage : SEED_ADMIN_PHONE=+22901XXXXXXXX SEED_ADMIN_PASSWORD='…' npx prisma db seed
 */
import "dotenv/config";
import { hash } from "@node-rs/argon2";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";

const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }) });

const CATEGORIES = [
  { slug: "fresh-food", name: "Fresh Food", theme: "mint", position: 1, tagline: "La cuisine du quotidien, d'ici et d'ailleurs", description: "Plats béninois et africains, cuisine internationale, plats du jour, sandwichs, wraps, burgers, salades et bowls." },
  { slug: "fresh-fit", name: "Fresh Fit", theme: "dark", position: 2, tagline: "Des repas riches en protéines pour les sportifs", description: "Poulet, poisson, œufs, bowls protéinés et repas énergétiques." },
  { slug: "fresh-balance", name: "Fresh Balance", theme: "grape", position: 3, tagline: "Équilibre et portions maîtrisées", description: "Salades complètes, bowls équilibrés, repas riches en fibres." },
  { slug: "fresh-drinks", name: "Fresh Drinks", theme: "sun", position: 4, tagline: "Smoothies et jus naturels", description: "Smoothies aux fruits, jus naturels, smoothies protéinés et à l'avoine." },
];

async function main() {
  for (const c of CATEGORIES) {
    await db.category.upsert({ where: { slug: c.slug }, update: {}, create: c });
  }
  await db.setting.upsert({ where: { key: "cashOnDelivery" }, update: {}, create: { key: "cashOnDelivery", value: "true" } });
  await db.setting.upsert({ where: { key: "pickupEnabled" }, update: {}, create: { key: "pickupEnabled", value: "true" } });

  const phone = process.env.SEED_ADMIN_PHONE;
  const password = process.env.SEED_ADMIN_PASSWORD;
  if (phone && password) {
    if (password.length < 10) throw new Error("SEED_ADMIN_PASSWORD : 10 caractères minimum");
    if (!/^\+\d{8,15}$/.test(phone)) throw new Error("SEED_ADMIN_PHONE au format +22901XXXXXXXX");
    await db.user.upsert({
      where: { phone },
      update: { role: "SUPER_ADMIN", isActive: true },
      create: { phone, name: process.env.SEED_ADMIN_NAME ?? "Fondateur", role: "SUPER_ADMIN", passwordHash: await hash(password) },
    });
    console.log(`Super administrateur prêt : ${phone}`);
  } else {
    console.log("SEED_ADMIN_PHONE / SEED_ADMIN_PASSWORD absents : aucun compte admin créé.");
  }
  console.log("Gammes et réglages de base en place.");
}

main().finally(() => db.$disconnect());

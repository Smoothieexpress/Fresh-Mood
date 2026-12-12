/**
 * Parcours de bout en bout des modules phase 3 : formules d'abonnement, stocks/recettes, livreur,
 * favoris, adresses, fidélité, mot de passe oublié, assistant IA (avec une fausse API si besoin).
 * Usage : BASE_URL=… ADMIN_PHONE=… ADMIN_PASSWORD=… [ADMIN_ACCESS_KEY=…] node tests/e2e/phase3.cjs [dossier-captures]
 */
const { chromium, devices } = require("playwright");
const assert = require("node:assert/strict");

const BASE = process.env.BASE_URL ?? "http://localhost:3100";
const SHOTS = process.argv[2];
const STAMP = String(Date.now()).slice(-6);
const CLIENT_PHONE = `0196${STAMP}`;
const COURIER_PHONE = `0195${STAMP}`;
const PLAN = `Test Fit ${STAMP}`;
const ING = `Bissap test ${STAMP}`;
const results = [];
const shot = async (p, name, full = true) => SHOTS && p.screenshot({ path: `${SHOTS}/${name}.png`, fullPage: full });
async function step(name, fn) {
  try { await fn(); results.push(["OK", name]); console.log("OK ·", name); }
  catch (e) { results.push(["ÉCHEC", name]); console.log("ÉCHEC ·", name, "·", e.message.split("\n").slice(0, 3).join(" | ")); if (SHOTS && global.__p) await global.__p.screenshot({ path: `${SHOTS}/echec-${results.length}.png`, fullPage: true }).catch(() => {}); }
}
async function staffLogin(page, phone, password, expect) {
  await page.goto(process.env.ADMIN_ACCESS_KEY ? `${BASE}/acces/${process.env.ADMIN_ACCESS_KEY}` : `${BASE}/admin`);
  await page.waitForURL(/\/connexion/, { waitUntil: "commit" });
  await page.getByLabel("Téléphone").fill(phone);
  await page.getByLabel("Mot de passe").fill(password);
  await page.getByRole("button", { name: "Se connecter" }).click();
  await page.waitForURL(expect, { waitUntil: "commit" });
}

(async () => {
  const browser = await chromium.launch();
  const admin = await (await browser.newContext({ viewport: { width: 1360, height: 900 } })).newPage();
  const client = await (await browser.newContext({ ...devices["iPhone 13"] })).newPage();
  const errors = [];
  for (const p of [admin, client]) p.on("pageerror", (e) => errors.push(e.message));
  let subCode = "", orderCode = "";

  await step("Admin : connexion et nouveaux menus", async () => {
    global.__p = admin;
    await staffLogin(admin, process.env.ADMIN_PHONE, process.env.ADMIN_PASSWORD, /\/admin$/);
    for (const l of ["Livraisons", "Abonnements", "Stocks & recettes", "SMS envoyés", "Assistant IA"]) await admin.getByRole("link", { name: l }).first().waitFor();
  });

  await step("Admin : création d'une formule d'abonnement", async () => {
    await admin.goto(`${BASE}/admin/abonnements/formules`);
    const f = admin.locator("form", { has: admin.getByRole("button", { name: "Créer la formule" }) });
    await f.getByLabel("Nom").fill(PLAN);
    await f.getByLabel(/Prix total/).fill("15000");
    await f.getByLabel("Jours par semaine").fill("3");
    await f.getByLabel("Semaines").fill("1");
    await f.getByLabel("Description").fill("Formule de test e2e");
    await f.getByRole("button", { name: "Créer la formule" }).click();
    await admin.getByText(`${PLAN} — 15 000 F`).waitFor();
  });

  await step("Admin : ingrédient, achat, recette et marge", async () => {
    await admin.goto(`${BASE}/admin/stocks`);
    const f = admin.locator("form", { has: admin.getByRole("button", { name: "Ajouter l'ingrédient" }) });
    await f.getByLabel("Nom").fill(ING);
    await f.locator("select[name=unit]").selectOption("ml");
    await f.getByLabel("Seuil d'alerte").fill("1000");
    await f.getByLabel(/Coût par unité/).fill("0.5");
    await f.getByRole("button", { name: "Ajouter l'ingrédient" }).click();
    await admin.getByRole("heading", { name: ING }).waitFor();
    await admin.getByLabel("Quantité en ml").fill("1200");
    await admin.getByRole("button", { name: "OK" }).click();
    await admin.getByText("Stock actuel : 1 200 ml").waitFor();
    await admin.goto(`${BASE}/admin/stocks/recettes`);
    await admin.locator("tr", { hasText: "Jus de bissap" }).getByRole("link").click();
    await admin.getByLabel("Ingrédient").selectOption({ label: `${ING} (ml)` });
    await admin.getByLabel("Quantité par portion").fill("300");
    await admin.getByRole("button", { name: "Enregistrer" }).click();
    await admin.getByText(`${ING} · 300 ml · 150 F`).waitFor();
    await shot(admin, "admin-recette");
  });

  await step("Admin : création d'un compte livreur", async () => {
    await admin.goto(`${BASE}/admin/utilisateurs`);
    const f = admin.locator("form", { has: admin.getByRole("button", { name: "Créer le compte" }) });
    await f.getByLabel("Nom").fill(`Livreur ${STAMP}`);
    await f.getByLabel("Téléphone").fill(COURIER_PHONE);
    await f.getByLabel("Rôle").selectOption("COURIER");
    await f.getByLabel("Mot de passe provisoire").fill("livreur-test-123");
    await f.getByRole("button", { name: "Créer le compte" }).click();
    await admin.getByText("Compte créé").waitFor();
  });

  await step("Client : inscription, favori et adresse enregistrée", async () => {
    global.__p = client;
    await client.goto(`${BASE}/inscription`);
    await client.getByLabel("Nom").fill("Awa Test");
    await client.getByLabel("Téléphone").fill(CLIENT_PHONE);
    await client.getByLabel(/Mot de passe/).fill("client-test-123");
    await client.getByRole("button", { name: "Créer mon compte" }).click();
    await client.waitForURL(/\/compte/, { waitUntil: "commit" });
    await client.goto(`${BASE}/menu`);
    await client.getByRole("button", { name: "Ajouter Jus de bissap aux favoris" }).first().click();
    await client.getByRole("button", { name: "Retirer Jus de bissap des favoris" }).first().waitFor();
    await client.goto(`${BASE}/compte`);
    await client.locator("#favoris").getByText("Jus de bissap").waitFor();
    const f = client.locator("#adresses form").last();
    await f.getByLabel("Nom").fill("Maison");
    await f.getByLabel("Zone").selectOption({ label: "Cotonou centre (exemple)" });
    await f.getByLabel("Adresse").fill("Rue 45, Haie Vive");
    await f.getByLabel("Point de repère").fill("Portail vert");
    await f.getByRole("button").click();
    await client.locator("#adresses").getByText("Rue 45, Haie Vive").waitFor();
    await shot(client, "compte-mobile");
  });

  await step("Client : souscription à un programme (prix fixé par le serveur)", async () => {
    await client.goto(`${BASE}/programmes`);
    await client.locator("article", { hasText: PLAN }).getByRole("link", { name: "Choisir ce programme" }).click();
    await client.getByText("Jours de livraison").waitFor();
    for (const d of ["Lundi", "Mercredi", "Vendredi"]) await client.locator("label", { hasText: d }).click();
    await client.getByLabel("Mes adresses").selectOption({ label: "Maison" });
    await shot(client, "programme-mobile");
    await client.getByRole("button", { name: "Valider mon abonnement" }).click();
    await client.waitForURL(/\/compte\/abonnements\/AB-/, { waitUntil: "commit" });
    subCode = client.url().split("/").pop();
    await client.getByText("En attente de paiement : 15 000 F").waitFor();
    assert.equal(await client.getByText("Prévue").count(), 3);
    await client.getByRole("button", { name: "Reporter" }).first().click();
    await client.getByText("Reportée").waitFor();
    assert.equal(await client.getByText("Prévue").count(), 3);
    await shot(client, "abonnement-mobile");
  });

  await step("Admin : activation de l'abonnement après paiement + SMS journalisé", async () => {
    global.__p = admin;
    await admin.goto(`${BASE}/admin/abonnements?statut=PENDING_PAYMENT`);
    await admin.getByRole("link", { name: subCode }).click();
    await admin.getByRole("button", { name: /Activer/ }).click();
    await admin.getByText("Actif", { exact: true }).first().waitFor();
    await admin.goto(`${BASE}/admin/notifications`);
    await admin.getByText(new RegExp(`abonnement ${subCode} est actif`)).first().waitFor();
  });

  await step("Client : commande avec adresse enregistrée", async () => {
    global.__p = client;
    await client.goto(`${BASE}/produit/exemple-jus-bissap`);
    await client.getByRole("button", { name: /^Commander$/ }).click();
    await client.waitForURL(/\/panier/, { waitUntil: "commit" });
    // 3 jus = 2 100 F, au-dessus du minimum de la zone (2 000 F)
    await client.getByRole("button", { name: "Augmenter Jus de bissap" }).click();
    await client.getByRole("button", { name: "Augmenter Jus de bissap" }).click();
    await client.getByText("2 100 F").first().waitFor();
    await client.getByRole("link", { name: "Valider ma commande" }).click();
    await client.waitForURL(/\/commande/, { waitUntil: "commit" });
    await client.getByText("Mes adresses").waitFor();
    assert.equal(await client.getByLabel(/^Adresse/).inputValue(), "Rue 45, Haie Vive");
    await client.getByRole("button", { name: "Confirmer la commande" }).click();
    await client.waitForURL(/\/suivi\//, { waitUntil: "commit" });
    await client.goto(`${BASE}/compte`);
    orderCode = (await client.locator("#commandes").getByText(/FM-[A-Z0-9]{6}/).first().textContent()).match(/FM-[A-Z0-9]{6}/)[0];
  });

  await step("Admin : préparation (stock déduit), prête, affectation au livreur", async () => {
    global.__p = admin;
    await admin.goto(`${BASE}/admin/commandes`);
    await admin.getByRole("link", { name: orderCode }).click();
    await admin.getByRole("button", { name: "Confirmer", exact: true }).click();
    await admin.getByText("Confirmée").first().waitFor();
    const back = admin.url();
    await admin.goto(`${BASE}/admin/cuisine`);
    const card = admin.locator("article", { hasText: orderCode });
    await card.getByRole("button", { name: "Commencer" }).click();
    await admin.locator("article", { hasText: orderCode }).getByRole("button", { name: "Marquer prête" }).click();
    await admin.goto(back);
    await admin.getByText("Prête").first().waitFor();
    await admin.getByLabel("Affecter à").selectOption({ label: `Livreur ${STAMP}` });
    await admin.getByRole("button", { name: "Enregistrer" }).click();
    await admin.goto(`${BASE}/admin/stocks`);
    await admin.locator("tr", { hasText: ING }).getByText("300 ml ⚠").waitFor(); // 1 200 − 3 × 300
  });

  await step("Livreur : ne voit que ses livraisons, part puis livre", async () => {
    const c = await (await browser.newContext({ ...devices["iPhone 13"] })).newPage();
    global.__p = c;
    c.on("pageerror", (e) => errors.push(e.message));
    await staffLogin(c, COURIER_PHONE, "livreur-test-123", /\/admin\/livraisons/);
    await c.getByText(orderCode).waitFor();
    await c.getByRole("link", { name: /Itinéraire/ }).first().waitFor();
    await shot(c, "livreur-mobile");
    await c.getByRole("button", { name: "Je pars livrer" }).click();
    await c.getByRole("button", { name: /Livrée/ }).click();
    await c.getByText("Aucune livraison pour toi").waitFor();
    await c.goto(`${BASE}/admin/produits`);
    await c.waitForURL(/\/admin\/refuse/, { waitUntil: "commit" });
  });

  await step("Client : points fidélité crédités à la livraison", async () => {
    global.__p = client;
    await client.goto(`${BASE}/compte`);
    await client.locator("#fidelite li", { hasText: "Commande livrée" }).getByText("+21").waitFor(); // 2 100 F payés hors livraison
  });

  await step("Assistant : reconnaît le client et lit ses commandes", async () => {
    await client.goto(`${BASE}/menu`);
    await client.getByRole("button", { name: "Ouvrir l'assistant Fresh Mood" }).click();
    await client.getByText("Je vois aussi tes commandes").waitFor();
    await client.getByLabel("Ta question").fill("Où en est ma dernière commande ?");
    await client.getByRole("button", { name: "Envoyer" }).click();
    await client.getByRole("dialog").getByText(new RegExp(orderCode)).waitFor({ timeout: 30000 });
    await client.getByRole("dialog").getByText(/question\(s\) restante\(s\)/).waitFor();
    await shot(client, "assistant-mobile", false);
  });

  await step("Mot de passe oublié : message clair sans fournisseur SMS", async () => {
    const p = await (await browser.newContext()).newPage();
    await p.goto(`${BASE}/mot-de-passe-oublie`);
    await p.getByLabel("Numéro de téléphone du compte").fill(CLIENT_PHONE);
    await p.getByRole("button", { name: "Recevoir un code par SMS" }).click();
    await p.getByText(/WhatsApp|Code envoyé|code/i).first().waitFor();
  });

  console.log(`\n${results.filter((r) => r[0] === "OK").length}/${results.length} étapes réussies`);
  if (errors.length) console.log("Erreurs JavaScript :", errors);
  await browser.close();
  process.exit(results.some((r) => r[0] !== "OK") || errors.length ? 1 : 0);
})();

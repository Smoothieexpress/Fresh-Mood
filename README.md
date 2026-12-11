# Fresh Mood — plateforme web

Site de commande, espace client, cuisine et administration de Fresh Mood (Cotonou, Abomey-Calavi).
Next.js 16 (App Router), PostgreSQL et Prisma 7, Tailwind CSS 4.

## État du projet

### Construit et testé
- Site public : accueil, menu avec filtres, pages des 4 gammes, fiche produit avec personnalisation (étapes, suppléments, tailles), livraison, contact, pages de contenu, SEO (sitemap, robots, JSON-LD).
- Panier, validation de commande (livraison par zone ou retrait), code promo, commande sans compte.
- Suivi de commande par lien privé (statut actualisé automatiquement, **sans GPS**), reçu imprimable.
- Comptes clients par téléphone et mot de passe ; les commandes passées sans compte sont rattachées à l'inscription.
- Administration : tableau de bord (chiffres réels uniquement), commandes, écran cuisine, produits avec photo, gammes, zones de livraison, promotions, clients, utilisateurs et rôles, réglages.
- Sécurité de base : prix et totaux recalculés côté serveur, commandes idempotentes (pas de doublon en cas de double clic), sessions en base, mots de passe Argon2, permissions par rôle, journal d'audit.

Tests : `npm test` (24 tests unitaires et d'intégration) et `tests/e2e/parcours.cjs` (14 étapes de bout en bout, de la commande à la livraison).

### Pas encore fait (phase 3)
- **Paiements réels** MTN MoMo, Moov Money et carte via un prestataire (FedaPay ou KKiaPay) avec webhooks. Aujourd'hui : `PAYMENT_MODE=demo` (aucun argent ne circule) et paiement à la livraison. Un paiement peut être marqué « reçu » à la main dans l'admin avec sa référence de transaction.
- Espace livreur, stocks et recettes, programmes et abonnements, fidélité, adresses enregistrées et favoris.
- Réinitialisation du mot de passe par SMS : pour l'instant, c'est l'équipe qui le réinitialise depuis l'admin.
- Photos réelles des produits (l'admin peut déjà les téléverser ; sinon une illustration de la gamme s'affiche).
- CGV et politique de confidentialité : brouillons à faire relire par un juriste (Code du numérique, APDP).

### Données d'exemple
`npm run demo:add` crée 10 produits `exemple-*`, 3 zones « (exemple) » et le code `EXEMPLE10`. **Les prix, zones et frais sont fictifs.** Retirez-les avant l'ouverture avec `npm run demo:remove`, puis saisissez la vraie carte dans l'admin.

## Installation

Prérequis : Node.js 20 ou plus, PostgreSQL 14 ou plus.

```bash
npm install
cp .env.example .env          # puis remplir les valeurs
npm run db:migrate            # crée les tables
npm run db:seed               # crée les 4 gammes et le compte super-admin
npm run demo:add              # facultatif : données d'exemple
npm run dev                   # http://localhost:3000
```

Administration : `/admin`, avec le téléphone et le mot de passe définis dans `SEED_ADMIN_*`.

## Commandes utiles

| Commande | Rôle |
|---|---|
| `npm run build` / `npm run start` | Build et serveur de production |
| `npm run typecheck` | Vérification TypeScript |
| `npm test` | Tests unitaires et d'intégration (base PostgreSQL requise) |
| `BASE_URL=… ADMIN_PHONE=… ADMIN_PASSWORD=… node tests/e2e/parcours.cjs` | Parcours de bout en bout (Playwright) contre un serveur lancé |

## Déploiement (Vercel + Supabase)

1. **Supabase** : créer un projet (région Europe, ex. Paris). Dans *Connect*, copier l'adresse « Transaction pooler » (port 6543) et l'adresse « Session pooler » ou « Direct » (port 5432). Dans *Project Settings → API*, copier l'URL du projet et la clé `service_role`.
2. **Vercel** : *Add New → Project*, importer le dépôt GitHub, branche `plateforme`. Renseigner les variables :
   `DATABASE_URL` (port 6543), `DIRECT_URL` (port 5432), `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `NEXT_PUBLIC_SITE_URL`, `PAYMENT_MODE=demo`, `SEED_ADMIN_PHONE`, `SEED_ADMIN_PASSWORD`, `SEED_ADMIN_NAME`.
3. Déployer. `vercel.json` lance `npm run vercel-build` : migrations, création des gammes et du compte admin (sans écraser un mot de passe existant), puis build.
4. Les photos envoyées depuis l'admin vont dans le bucket public `produits` de Supabase, créé automatiquement au premier envoi.
5. Nom de domaine : *Vercel → Settings → Domains*, puis modifier les DNS chez le registraire.

Hors Vercel (VPS) : `npm ci && npx prisma migrate deploy && npm run build && npm run start`, avec `UPLOAD_DIR` sur un disque persistant et HTTPS obligatoire.

## Guide rapide pour le fondateur

- **Accès à l'administration** : l'admin n'est lié nulle part sur le site. On y entre par le lien secret `https://<site>/acces/<ADMIN_ACCESS_KEY>` (variable d'environnement Vercel), une fois par appareil ; ensuite `/admin` fonctionne sur cet appareil pendant 1 an. Sans ce passage, `/admin` affiche « page introuvable ». Le mot de passe reste demandé. Pour changer le lien : modifier `ADMIN_ACCESS_KEY` sur Vercel et redéployer (les anciens appareils devront repasser par le nouveau lien).
- **Produits** : Admin → Produits → Nouveau. Nom, gamme, prix en FCFA, photo, étapes de personnalisation (préréglages « Bowl », « Tailles »…). Les valeurs nutritionnelles ne s'affichent comme validées que si vous cochez la case.
- **Rendre un produit indisponible** : bouton dans la liste des produits ; il disparaît du site sans être supprimé.
- **Zones de livraison** : Admin → Zones (frais, minimum de commande, activation).
- **Commandes** : Admin → Commandes ; la cuisine utilise l'écran Cuisine (en préparation → prête).
- **Équipe** : Admin → Utilisateurs (rôles : admin, responsable cuisine, cuisine, gestion commandes, livreur).
- **Réglages** : numéro WhatsApp, réseaux sociaux, paiement à la livraison, retrait sur place.

## Structure

```
prisma/            schéma, migrations, seed
scripts/           données d'exemple
src/app/(site)/    pages publiques et espace client
src/app/admin/     administration et cuisine
src/actions/       actions serveur (commande, connexion, admin)
src/lib/           logique métier (prix, commandes, statuts, permissions)
src/components/    composants d'interface
tests/             tests unitaires, intégration, e2e
```

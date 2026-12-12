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

### Phase 3 (construit et testé)
- **Programmes et abonnements** : formules créées dans Admin → Abonnements → Formules, page publique `/programmes`, souscription (jours, créneau, date de début ≥ J+2, livraison ou retrait), prix et calendrier calculés par le serveur. L'abonnement reste « en attente de paiement » jusqu'à ce que l'équipe l'active après avoir **réellement** reçu le paiement. Le client suit son calendrier dans « Mon compte » et peut reporter une livraison 48 h avant ; l'équipe met en pause, reprend, annule et coche les livraisons du jour.
- **Espace livreur** : le compte « Livreur » ne voit que ses livraisons (appel, itinéraire Google Maps, montant à encaisser, « Je pars » puis « Livrée »). Le responsable affecte les livreurs dans Admin → Livraisons ou sur la fiche commande.
- **Stocks et recettes** : ingrédients (coût réel, seuil d'alerte), achats, pertes, inventaires, recettes par produit avec coût matière et marge. Le stock est déduit quand la commande passe « en préparation ». Alerte « Stock bas » sur le tableau de bord.
- **Fidélité** : points gagnés à la livraison, utilisables au paiement (règles dans Réglages), rendus si la commande est annulée.
- **Adresses enregistrées et favoris** dans « Mon compte » et au moment de commander.
- **SMS** : suivi de commande, abonnements, code « mot de passe oublié ». Il faut choisir un fournisseur (`SMS_PROVIDER`) ; sans fournisseur, rien n'est envoyé et le client est orienté vers WhatsApp. Journal dans Admin → SMS envoyés.
- **Assistant IA « Mood »** (Claude d'Anthropic) : connaît le site, le menu, les zones et les formules ; reconnaît le client connecté (commandes, habitudes, favoris, abonnement, points) ; répond aux questions de nutrition avec prudence (pas d'avis médical). Quotas par jour (client, visiteur, total du site) réglables dans Réglages ; suivi d'usage et de coût estimé dans Admin → Assistant IA. Invisible tant que `ANTHROPIC_API_KEY` n'est pas renseignée.

Tests : `npm test` (33 tests unitaires et d'intégration), `tests/e2e/parcours.cjs` (14 étapes) et `tests/e2e/phase3.cjs` (13 étapes : formule, stock, livreur, favoris, adresse, abonnement, fidélité, assistant, mot de passe oublié). L'assistant a été testé contre une fausse API locale (`ANTHROPIC_BASE_URL`) : le vrai modèle n'a pas encore été appelé.

### Paiement en ligne KKiaPay (construit, testé contre une fausse API)
- Le client choisit MTN, Moov ou carte, valide, puis la fenêtre officielle KKiaPay s'ouvre sur sa page de suivi (bouton « Payer maintenant » si elle a été fermée).
- Après paiement, **le serveur vérifie la transaction auprès de KKiaPay** avec les clés privée et secrète (`/api/v1/transactions/status`, endpoint du SDK officiel) : statut `SUCCESS`, montant exact, transaction utilisable une seule fois. La commande passe alors « en attente de confirmation » et un SMS est envoyé.
- Client débité mais page fermée trop tôt : dans la fiche commande, saisir l'ID de transaction KKiaPay → « Vérifier chez KKiaPay » (jamais de validation à l'aveugle).
- Activation : variables `KKIAPAY_PUBLIC_KEY`, `KKIAPAY_PRIVATE_KEY`, `KKIAPAY_SECRET_KEY`, `KKIAPAY_SANDBOX` puis `PAYMENT_MODE=live`. Sans elles, le site reste en mode démonstration.
- Non fait : webhook KKiaPay (documentation inaccessible depuis l'environnement de développement) et paiement en ligne des abonnements.

### Pas encore fait
- Fournisseur SMS à choisir et configurer.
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
| `… node tests/e2e/phase3.cjs` | Parcours des modules phase 3 (lancer le serveur avec `ANTHROPIC_API_KEY` et, pour tester sans frais, `ANTHROPIC_BASE_URL` vers une fausse API) |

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
- **Réglages** : numéro WhatsApp, réseaux sociaux, paiement à la livraison, retrait sur place, SMS, fidélité, assistant IA (quotas et notes libres que l'assistant lit : horaires, nouveautés, ruptures…).
- **Assistant IA** : créer une clé sur console.anthropic.com, l'ajouter dans Vercel (`ANTHROPIC_API_KEY`, sensible), redéployer. Le modèle par défaut est `claude-haiku-5-5`, le moins cher (moins de 0,001 $ par question environ) ; pour des réponses plus fines, mettre `ASSISTANT_MODEL=claude-sonnet-5-5` ou `claude-opus-5-5`. La clé API se paie à part, sur console.anthropic.com : elle n'est pas incluse dans un abonnement Claude. Fixer aussi une limite de dépense mensuelle dans la console Anthropic.
- **Abonnements** : Admin → Abonnements → Formules pour créer les offres ; activer chaque abonnement après réception du paiement ; cocher les livraisons du jour.
- **Livreurs** : créer un utilisateur au rôle « Livreur », lui donner le lien d'accès secret ; il ne voit que ses livraisons.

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

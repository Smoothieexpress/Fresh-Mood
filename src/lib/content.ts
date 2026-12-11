/**
 * Contenus éditoriaux des pages publiques.
 * Rédigés à partir du brief du fondateur ; à relire et compléter avant la mise en ligne.
 * Les pages légales sont des projets à faire valider par un professionnel du droit.
 */

export type Block = { h?: string; p?: string[]; list?: string[] };
export type ContentPage = { title: string; description: string; intro: string; blocks: Block[]; draft?: boolean };

export const PAGES: Record<string, ContentPage> = {
  "notre-histoire": {
    title: "Notre histoire",
    description: "Fresh Mood, d'un bar à smoothies à une marque de restauration et de nutrition au Bénin.",
    intro: "Fresh Mood est né d'un bar à smoothies. Aujourd'hui, la marque grandit pour te proposer bien plus que des boissons.",
    blocks: [
      {
        h: "Du smoothie à l'assiette",
        p: [
          "Au départ, Fresh Mood, c'était des smoothies et des jus naturels, préparés avec des fruits frais et beaucoup de bonne humeur.",
          "Nous relançons la marque avec une ambition plus large : des repas du quotidien, des repas pour les sportifs, des menus équilibrés et toujours nos boissons naturelles. Le tout, livré à Cotonou et Abomey-Calavi.",
        ],
      },
      {
        h: "Ce qui ne change pas",
        list: ["Le naturel", "La bonne humeur", "La simplicité", "L'énergie"],
      },
    ],
  },
  "notre-concept": {
    title: "Notre concept",
    description: "Healthy Food, Everyday Meals, Natural Drinks : les quatre gammes Fresh Mood.",
    intro: "Bien manger, se faire plaisir et se sentir bien. Quatre gammes pour toutes les envies.",
    blocks: [
      { h: "Fresh Food", p: ["La cuisine du quotidien : plats béninois et africains, cuisine internationale, plats du jour, sandwichs, wraps, burgers, salades et bowls."] },
      { h: "Fresh Fit", p: ["Des repas riches en protéines pour accompagner ton entraînement : poulet, poisson, œufs, bowls protéinés et smoothies nourrissants."] },
      { h: "Fresh Balance", p: ["Des repas équilibrés aux portions maîtrisées, riches en fibres, avec les informations nutritionnelles quand elles sont validées. Aucun résultat médical ou perte de poids n'est promis."] },
      { h: "Fresh Drinks", p: ["Smoothies, jus naturels, smoothies protéinés ou à l'avoine : préparés à la commande avec des fruits frais."] },
    ],
  },
  "comment-commander": {
    title: "Comment commander ?",
    description: "Commander chez Fresh Mood en ligne ou sur WhatsApp, payer par Mobile Money, se faire livrer.",
    intro: "Commander prend moins de deux minutes.",
    blocks: [
      {
        h: "En ligne",
        list: [
          "Choisis tes plats et boissons dans le menu, personnalise si tu veux.",
          "Valide ton panier, indique ton adresse et un point de repère.",
          "Choisis ton moyen de paiement.",
          "Suis ta commande en direct grâce au lien de suivi.",
        ],
      },
      { h: "Sur WhatsApp ou par téléphone", p: ["Tu peux aussi nous écrire sur WhatsApp : l'équipe enregistre ta commande pour toi."] },
      { h: "Sans compte", p: ["Le compte est facultatif. Il sert à retrouver ton historique et tes informations."] },
    ],
  },
  faq: {
    title: "Questions fréquentes",
    description: "Livraison, paiement, allergies, abonnements : les réponses à tes questions sur Fresh Mood.",
    intro: "Tu ne trouves pas ta réponse ? Écris-nous sur WhatsApp.",
    blocks: [
      { h: "Où livrez-vous ?", p: ["À Cotonou et Abomey-Calavi, selon les zones affichées sur la page Livraison. D'autres zones seront ajoutées progressivement."] },
      { h: "Comment payer ?", p: ["Par Mobile Money (MTN, Moov), carte bancaire ou à la livraison lorsque cette option est proposée. Le paiement en ligne sera activé prochainement."] },
      { h: "Puis-je suivre ma commande ?", p: ["Oui, un lien de suivi est créé à chaque commande. Il se met à jour automatiquement. Il n'y a pas de suivi GPS en direct du livreur."] },
      { h: "J'ai une allergie, que faire ?", p: ["Les allergènes connus sont indiqués sur chaque fiche produit. Signale ton allergie dans la note de commande. Notre cuisine manipule plusieurs ingrédients : nous ne pouvons pas garantir l'absence totale de traces."] },
      { h: "Les valeurs nutritionnelles sont-elles fiables ?", p: ["Elles sont calculées à partir de nos fiches recettes et affichées uniquement une fois validées. Elles restent indicatives et ne remplacent pas un avis médical."] },
      { h: "Proposez-vous des abonnements ?", p: ["Les programmes et abonnements arrivent bientôt. Les entreprises peuvent déjà nous contacter pour des commandes groupées."] },
    ],
  },
  programmes: {
    title: "Programmes alimentaires",
    description: "Programmes Fresh Fit, Fresh Balance et déjeuner : tes repas de la semaine planifiés et livrés.",
    intro: "Des repas planifiés à l'avance, livrés les jours de ton choix. Les formules sont en préparation.",
    blocks: [
      { h: "Programme Fresh Fit", p: ["Pour les sportifs qui veulent des repas riches en protéines sans y penser chaque jour."] },
      { h: "Programme Fresh Balance", p: ["Des repas équilibrés et des portions maîtrisées pour ton quotidien. Pas un régime médical."] },
      { h: "Programme déjeuner", p: ["Ton déjeuner livré au bureau, du lundi au vendredi."] },
      { h: "Entreprises et salles de sport", p: ["Commandes groupées et offres partenaires : contacte-nous."] },
    ],
  },
  abonnements: {
    title: "Abonnements",
    description: "Abonnements hebdomadaires et mensuels Fresh Mood.",
    intro: "Les abonnements hebdomadaires et mensuels arrivent bientôt : choisis ta durée, tes jours et ton adresse, suspends selon les conditions.",
    blocks: [{ h: "Être prévenu·e du lancement", p: ["Inscris-toi à la newsletter depuis la page d'accueil, ou écris-nous sur WhatsApp."] }],
  },
  "conditions-generales": {
    title: "Conditions générales",
    description: "Conditions générales d'utilisation et de vente du site Fresh Mood.",
    intro: "Ces conditions encadrent l'utilisation du site et les commandes passées auprès de Fresh Mood.",
    draft: true,
    blocks: [
      { h: "1. Objet", p: ["Le site permet de consulter le menu de Fresh Mood, de passer commande de repas et de boissons, et de suivre ces commandes."] },
      { h: "2. Commandes", p: ["Une commande est enregistrée à sa validation. Elle est préparée après confirmation par Fresh Mood et, pour les paiements en ligne, après confirmation du paiement par le prestataire.", "Fresh Mood peut annuler une commande en cas d'indisponibilité d'un produit ou d'impossibilité de livrer ; le client en est informé et, le cas échéant, remboursé."] },
      { h: "3. Prix", p: ["Les prix sont indiqués en francs CFA (FCFA), toutes taxes applicables comprises. Les frais de livraison dépendent de la zone et sont affichés avant la validation."] },
      { h: "4. Paiement", p: ["Les moyens de paiement proposés sont affichés lors de la commande. Fresh Mood ne conserve aucune donnée de carte bancaire : les paiements en ligne sont traités par un prestataire agréé."] },
      { h: "5. Livraison", p: ["Les délais indiqués sont indicatifs. Le client doit fournir une adresse et un numéro de téléphone joignable. En cas d'absence prolongée, la commande peut être annulée sans remboursement des produits préparés."] },
      { h: "6. Réclamations", p: ["Toute réclamation doit être faite le jour même via WhatsApp ou le formulaire de contact, avec le numéro de commande."] },
      { h: "7. Allergies", p: ["Les allergènes connus sont indiqués. Les produits sont préparés dans une cuisine qui manipule de nombreux ingrédients ; l'absence de traces ne peut être garantie."] },
    ],
  },
  confidentialite: {
    title: "Politique de confidentialité",
    description: "Comment Fresh Mood collecte et protège tes données personnelles.",
    intro: "Fresh Mood collecte uniquement les données nécessaires pour préparer, livrer et suivre tes commandes.",
    draft: true,
    blocks: [
      { h: "Données collectées", list: ["Nom, numéro de téléphone et, si tu le donnes, email.", "Adresses et points de repère de livraison.", "Contenu et historique de tes commandes.", "Informations de paiement transmises par le prestataire (référence, statut) — jamais tes données de carte."] },
      { h: "Utilisation", list: ["Préparer, livrer et suivre tes commandes.", "Te contacter au sujet d'une commande.", "T'envoyer nos offres uniquement si tu l'as accepté ; tu peux te désinscrire à tout moment."] },
      { h: "Conservation et sécurité", p: ["Les mots de passe sont chiffrés de façon irréversible. L'accès aux données est limité au personnel qui en a besoin, selon son rôle."] },
      { h: "Tes droits", p: ["Tu peux demander l'accès, la rectification ou la suppression de tes données en nous contactant. Au Bénin, la protection des données personnelles est encadrée par le Code du numérique et contrôlée par l'Autorité de protection des données personnelles (APDP)."] },
    ],
  },
};

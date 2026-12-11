const nf = new Intl.NumberFormat("fr-FR");

/** 3500 → "3 500 F" */
export function fcfa(amount: number): string {
  // Espaces insécables : un montant ne se coupe jamais en fin de ligne.
  return `${nf.format(amount).replace(/[\s\u202f]/g, "\u00a0")}\u00a0F`;
}

export function slugify(input: string): string {
  return input
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

export function formatDateTime(d: Date): string {
  return new Intl.DateTimeFormat("fr-FR", {
    dateStyle: "short",
    timeStyle: "short",
    timeZone: "Africa/Porto-Novo",
  }).format(d);
}

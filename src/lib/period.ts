export type Period = { key: string; from: Date; to: Date; label: string };

/** Périodes du tableau de bord, calculées en heure du Bénin (UTC+1). */
export function resolvePeriod(sp: Record<string, string | string[] | undefined>): Period {
  const offset = 60 * 60_000;
  const nowLocal = new Date(Date.now() + offset);
  const startOfDay = new Date(Date.UTC(nowLocal.getUTCFullYear(), nowLocal.getUTCMonth(), nowLocal.getUTCDate()) - offset);
  const key = typeof sp.periode === "string" ? sp.periode : "jour";
  const to = new Date();
  if (key === "semaine") return { key, from: new Date(startOfDay.getTime() - 6 * 86400_000), to, label: "7 derniers jours" };
  if (key === "mois") return { key, from: new Date(startOfDay.getTime() - 29 * 86400_000), to, label: "30 derniers jours" };
  if (key === "perso" && typeof sp.du === "string" && typeof sp.au === "string") {
    const f = new Date(`${sp.du}T00:00:00+01:00`);
    const t = new Date(`${sp.au}T23:59:59+01:00`);
    if (!isNaN(f.getTime()) && !isNaN(t.getTime()) && f <= t) return { key, from: f, to: t, label: `du ${sp.du} au ${sp.au}` };
  }
  return { key: "jour", from: startOfDay, to, label: "Aujourd'hui" };
}

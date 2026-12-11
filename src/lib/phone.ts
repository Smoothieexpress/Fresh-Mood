/**
 * Normalise un numéro béninois au format international +229XXXXXXXXXX.
 * Depuis la réforme de la numérotation, les numéros mobiles ont 10 chiffres
 * et commencent par 01 ; un ancien numéro à 8 chiffres est complété par « 01 ».
 * Les numéros étrangers saisis avec un indicatif (+XXX) sont acceptés tels quels.
 * Retourne null si le numéro n'est pas exploitable.
 */
export function normalizePhone(raw: string): string | null {
  const cleaned = raw.replace(/[\s.\-()]/g, "");
  if (!cleaned) return null;
  let digits = cleaned;
  if (digits.startsWith("00")) digits = "+" + digits.slice(2);

  if (digits.startsWith("+")) {
    if (!/^\+\d{8,15}$/.test(digits)) return null;
    if (digits.startsWith("+229")) {
      const local = digits.slice(4);
      return normalizeLocal(local);
    }
    return digits;
  }
  if (!/^\d+$/.test(digits)) return null;
  if (digits.startsWith("229") && (digits.length === 11 || digits.length === 13)) {
    return normalizeLocal(digits.slice(3));
  }
  return normalizeLocal(digits);
}

function normalizeLocal(local: string): string | null {
  if (/^01\d{8}$/.test(local)) return `+229${local}`;
  if (/^\d{8}$/.test(local)) return `+22901${local}`;
  return null;
}

export function displayPhone(e164: string): string {
  if (e164.startsWith("+229") && e164.length === 14) {
    const l = e164.slice(4);
    return `+229 ${l.slice(0, 2)} ${l.slice(2, 4)} ${l.slice(4, 6)} ${l.slice(6, 8)} ${l.slice(8)}`;
  }
  return e164;
}

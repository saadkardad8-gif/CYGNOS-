// Calcul du compte à rebours de l'accueil. Fuseau du club : Maroc. La date est une journée entière (AAAA-MM-JJ).

/** Date du jour au Maroc, au format AAAA-MM-JJ. */
export const aujourdhuiMaroc = (maintenant = new Date()) =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Casablanca', year: 'numeric', month: '2-digit', day: '2-digit' }).format(maintenant);

/** Jours entiers avant la date (0 = aujourd'hui). Renvoie null si la date est vide, invalide ou déjà passée. */
export function joursRestants(date: string, aujourdhui = aujourdhuiMaroc()): number | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
  const cible = Date.parse(date + 'T00:00:00Z'), ref = Date.parse(aujourdhui + 'T00:00:00Z');
  if (isNaN(cible) || isNaN(ref)) return null;
  const j = Math.round((cible - ref) / 86400000);
  return j >= 0 ? j : null;
}

// Compte à rebours de l'accueil : il vise le prochain mercredi et repart chaque semaine. Fuseau du club : Maroc.

/** Date du jour au Maroc, au format AAAA-MM-JJ. */
export const aujourdhuiMaroc = (maintenant = new Date()) =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Casablanca', year: 'numeric', month: '2-digit', day: '2-digit' }).format(maintenant);

const MERCREDI = 3; // 0 = dimanche

/** Prochain mercredi (aujourd'hui compris) : nombre de jours à attendre (0 = c'est aujourd'hui) et date AAAA-MM-JJ. */
export function prochainMercredi(aujourdhui = aujourdhuiMaroc()): { jours: number; date: string } {
  const jour = new Date(aujourdhui + 'T00:00:00Z');
  const jours = (MERCREDI - jour.getUTCDay() + 7) % 7;
  return { jours, date: new Date(jour.getTime() + jours * 86400000).toISOString().slice(0, 10) };
}

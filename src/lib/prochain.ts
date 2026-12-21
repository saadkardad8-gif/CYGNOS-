import type { EvenementListe } from './db';
import { aujourdhuiMaroc } from './dates';

/** Prochain événement daté (aujourd'hui compris) et ceux qui suivent, d'après la date du jour au Maroc. */
export function evenementsAVenir(liste: EvenementListe[], aujourdhui = aujourdhuiMaroc()): EvenementListe[] {
  return liste.filter(e => /^\d{4}-\d{2}-\d{2}$/.test(e.date) && e.date >= aujourdhui).sort((a, b) => a.date.localeCompare(b.date) || a.titre.localeCompare(b.titre, 'fr'));
}

/** Instant du début de la journée de l'événement, à l'heure du Maroc (UTC+1 la plus grande partie de l'année). */
export const debutEvenement = (date: string) => Date.parse(`${date}T00:00:00+01:00`);

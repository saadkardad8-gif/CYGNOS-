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

// Événement hebdomadaire proposé aux visiteurs pour leur agenda (toute la journée : heure et lieu pas encore annoncés).
export const TITRE_MERCREDI = 'CYGNOS – mercredi du club';
export const DESCRIPTION_MERCREDI = 'Rendez-vous hebdomadaire du club de cybersécurité CYGNOS (ISGA), chaque mercredi.';
export const REPETITION_MERCREDI = 'FREQ=WEEKLY;BYDAY=WE';

const sansTirets = (iso: string) => iso.replace(/-/g, '');
const lendemain = (iso: string) => new Date(Date.parse(iso + 'T00:00:00Z') + 86400000).toISOString().slice(0, 10);

/** Lien « Ajouter à Google Agenda » : événement sur toute la journée, répété chaque mercredi à partir de `debut` (AAAA-MM-JJ). */
export const lienGoogleAgenda = (debut: string) =>
  'https://calendar.google.com/calendar/render?' + new URLSearchParams({
    action: 'TEMPLATE', text: TITRE_MERCREDI, details: DESCRIPTION_MERCREDI,
    dates: `${sansTirets(debut)}/${sansTirets(lendemain(debut))}`, recur: `RRULE:${REPETITION_MERCREDI}`
  }).toString();

const echapper = (t: string) => t.replace(/\\/g, '\\\\').replace(/;/g, '\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');

/** Fichier iCalendar (.ics) lisible par Apple Agenda, Outlook, Thunderbird et Google Agenda. */
export function fichierIcs(debut: string, url: string, maintenant = new Date()): string {
  const horodatage = maintenant.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  return [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//CYGNOS//Club de cybersecurite ISGA//FR', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
    'BEGIN:VEVENT', 'UID:mercredi-du-club@cygnos', `DTSTAMP:${horodatage}`,
    `DTSTART;VALUE=DATE:${sansTirets(debut)}`, `DTEND;VALUE=DATE:${sansTirets(lendemain(debut))}`,
    `RRULE:${REPETITION_MERCREDI}`, `SUMMARY:${echapper(TITRE_MERCREDI)}`, `DESCRIPTION:${echapper(DESCRIPTION_MERCREDI)}`,
    `URL:${url}`, 'TRANSP:TRANSPARENT', 'END:VEVENT', 'END:VCALENDAR', ''
  ].join('\r\n');
}

import { NextRequest, NextResponse } from 'next/server';
import { lireEvenement } from '@/lib/db';
import type { Contexte } from '@/lib/api';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Échappement des textes iCalendar (RFC 5545). */
const texte = (t: string) => t.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n|\r/g, '\\n');

/** Lignes de 75 octets au plus, coupées entre deux caractères. */
function plier(ligne: string): string {
  let sortie = '', courant = '';
  for (const c of ligne) {
    if (Buffer.byteLength(courant + c) > 75) { sortie += courant + '\r\n'; courant = ' '; }
    courant += c;
  }
  return sortie + courant + '\r\n';
}

/** Télécharge l’événement au format .ics : il s’ouvre dans Google Agenda, Outlook, Apple Calendrier… */
export async function GET(_req: NextRequest, { params }: Contexte) {
  const { id } = await params;
  const e = lireEvenement(id);
  if (!e || !/^\d{4}-\d{2}-\d{2}$/.test(e.date)) {
    return new NextResponse('Cet événement n’a pas encore de date : il ne peut pas être ajouté à un calendrier.', { status: 404, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
  }
  const debut = e.date.replace(/-/g, '');
  const fin = new Date(new Date(`${e.date}T00:00:00Z`).getTime() + 86_400_000).toISOString().slice(0, 10).replace(/-/g, ''); // événement sur la journée : la fin est exclusive
  const maintenant = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z');
  const description = (e.description ? e.description + '\n\n' : '') + 'Club CYGNOS, ISGA.';
  const lignes = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//CYGNOS//Evenements//FR', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:evenement-${e.id}@cygnos`,
    `DTSTAMP:${maintenant}`,
    `DTSTART;VALUE=DATE:${debut}`,
    `DTEND;VALUE=DATE:${fin}`,
    `SUMMARY:${texte('CYGNOS : ' + e.titre)}`,
    `DESCRIPTION:${texte(description)}`,
    ...(e.lieu.trim() ? [`LOCATION:${texte(e.lieu)}`] : []),
    `CATEGORIES:${texte(e.type)}`,
    'BEGIN:VALARM', 'TRIGGER:-P1D', 'ACTION:DISPLAY', `DESCRIPTION:${texte('Rappel : demain, ' + e.titre)}`, 'END:VALARM',
    'END:VEVENT', 'END:VCALENDAR'
  ];
  return new NextResponse(lignes.map(plier).join(''), { headers: {
    'Content-Type': 'text/calendar; charset=utf-8',
    'Content-Disposition': 'attachment; filename="cygnos-evenement.ics"',
    'Cache-Control': 'no-store'
  } });
}

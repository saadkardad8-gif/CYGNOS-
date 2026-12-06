import { SITE_URL } from '@/lib/data';
import { fichierIcs, prochainMercredi } from '@/lib/rebours';

export const dynamic = 'force-dynamic'; // le premier mercredi dépend du jour du téléchargement

/** Agenda du mercredi du club, à importer dans Apple Agenda, Outlook, etc. */
export function GET() {
  return new Response(fichierIcs(prochainMercredi().date, SITE_URL), { headers: {
    'Content-Type': 'text/calendar; charset=utf-8',
    'Content-Disposition': 'attachment; filename="cygnos-mercredi.ics"',
    'Cache-Control': 'no-store'
  } });
}

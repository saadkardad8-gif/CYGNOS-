import { NextRequest } from 'next/server';
import { z } from 'zod';
import { erreur, lireJson, origineOk, reponse } from '@/lib/api';
import { iaActive } from '@/lib/ia';
import { repondre } from '@/lib/assistant';
import { ipDe, limiter } from '@/lib/limite';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const schema = z.object({
  messages: z.array(z.object({ role: z.enum(['user', 'assistant']), content: z.string().trim().min(1).max(600) })).min(1).max(12)
});
/** Plafond de messages par jour pour tout le site : protège la facture si quelqu'un s'acharne depuis beaucoup d'adresses. */
const MAX_PAR_JOUR = Math.max(10, Number(process.env.ASSISTANT_MAX_JOUR) || 400);

/** Indique si l'assistant est disponible (la clé API est configurée). */
export async function GET() {
  return reponse({ actif: iaActive() && process.env.ASSISTANT_IA !== '0' });
}

export async function POST(req: NextRequest) {
  if (!origineOk(req)) return erreur('Requête refusée.', 403);
  if (!iaActive() || process.env.ASSISTANT_IA === '0') return erreur('L’assistant n’est pas disponible pour le moment.', 503);
  const ip = ipDe(req);
  const court = limiter('assistant:min:' + ip, 12, 10 * 60 * 1000);
  if (!court.ok) return erreur(`Doucement ! Réessaie dans ${Math.ceil(court.secondes / 60)} minute(s).`, 429);
  const jour = limiter('assistant:jour:' + ip, 60, 24 * 3600 * 1000);
  if (!jour.ok) return erreur('Tu as atteint la limite de messages pour aujourd’hui. Reviens demain, ou écris au club.', 429);
  const r = schema.safeParse(await lireJson(req));
  if (!r.success || r.data.messages[r.data.messages.length - 1].role !== 'user' || r.data.messages[0].role !== 'user' || r.data.messages.some((m, i) => m.role !== (i % 2 === 0 ? 'user' : 'assistant'))) return erreur('Message invalide.', 400);
  const global = limiter('assistant:global', MAX_PAR_JOUR, 24 * 3600 * 1000);
  if (!global.ok) return erreur('L’assistant se repose pour aujourd’hui. Écris au club sur WhatsApp ou Instagram.', 429);
  try {
    return reponse({ reponse: await repondre(r.data.messages) });
  } catch (e) {
    console.error('[assistant]', e instanceof Error ? e.message : 'erreur');
    return erreur('L’assistant est indisponible pour le moment. Réessaie dans un instant.', 502);
  }
}

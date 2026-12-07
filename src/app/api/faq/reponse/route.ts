import { NextRequest } from 'next/server';
import { ajouterReponseFaq, lireQuestionFaq } from '@/lib/db';
import { erreursParChamp, reponseFaqSchema } from '@/lib/validation';
import { erreur, lireJson, origineOk, reponse } from '@/lib/api';
import { cleDonneesOk } from '@/lib/chiffrement';
import { ipDe, limiter } from '@/lib/limite';

export const runtime = 'nodejs';

/** Réponse anonyme d'un visiteur à la question du club : limitée par IP, champ piège, texte chiffré. Aucune donnée personnelle n'est demandée. */
export async function POST(req: NextRequest) {
  if (!origineOk(req)) return erreur('Requête refusée : origine non autorisée.', 403);
  if (!cleDonneesOk()) return erreur('Le site n’est pas encore configuré. Réessayez plus tard.', 503);
  if (!lireQuestionFaq()) return erreur('Cette question n’est plus ouverte.', 409);
  if (!limiter('faqrep:' + ipDe(req), 5, 60 * 60 * 1000).ok) return erreur('Trop de réponses envoyées depuis cette connexion. Réessayez plus tard.', 429);
  if (!limiter('faqrep:global', 300, 60 * 60 * 1000).ok) return erreur('Le site reçoit beaucoup de demandes en ce moment. Réessayez dans un moment.', 429);

  const corps = await lireJson(req);
  if (!corps || typeof corps !== 'object') return erreur('Le formulaire est illisible. Rechargez la page et réessayez.');
  const r = reponseFaqSchema.safeParse(corps);
  if (!r.success) return reponse({ erreur: 'Le formulaire contient des erreurs.', erreurs: erreursParChamp(r.error) }, 400);
  if (r.data.site) return reponse({ ok: true }, 201); // robot : on fait semblant d’accepter
  ajouterReponseFaq(r.data.reponse);
  return reponse({ ok: true }, 201);
}

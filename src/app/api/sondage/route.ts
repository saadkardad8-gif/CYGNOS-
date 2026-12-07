import { NextRequest } from 'next/server';
import { randomBytes } from 'node:crypto';
import { voterSondage } from '@/lib/db';
import { erreursParChamp, sondageSchema } from '@/lib/validation';
import { erreur, lireJson, origineOk, reponse } from '@/lib/api';
import { cleDonneesOk, empreinteCle } from '@/lib/chiffrement';
import { ipDe, limiter } from '@/lib/limite';

export const runtime = 'nodejs';
const COOKIE_VOTANT = 'cygnos_votant';

/** Vote du sondage. Un bulletin par navigateur : un cookie anonyme (jamais l'adresse IP) identifie le bulletin, qui est remplacé si la personne revote.
 *  La limite par IP est large (réseau du campus partagé) ; elle ne sert qu'à freiner un robot. */
export async function POST(req: NextRequest) {
  if (!origineOk(req)) return erreur('Requête refusée : origine non autorisée.', 403);
  if (!cleDonneesOk()) return erreur('Le site n’est pas encore configuré pour le sondage. Réessayez plus tard.', 503);
  if (!limiter('sondage:' + ipDe(req), 40, 60 * 60 * 1000).ok) return erreur('Trop de votes depuis cette connexion. Réessayez plus tard.', 429);
  if (!limiter('sondage:global', 1000, 60 * 60 * 1000).ok) return erreur('Le site reçoit beaucoup de demandes en ce moment. Réessayez dans un moment.', 429);

  const corps = await lireJson(req);
  if (!corps || typeof corps !== 'object') return erreur('Le formulaire est illisible. Rechargez la page et réessayez.');
  const r = sondageSchema.safeParse(corps);
  if (!r.success) return reponse({ erreur: 'Le vote contient des erreurs.', erreurs: erreursParChamp(r.error) }, 400);
  if (r.data.site) return reponse({ ok: true }, 201); // robot : on fait semblant d’accepter

  let jeton = req.cookies.get(COOKIE_VOTANT)?.value ?? '';
  if (!/^[0-9a-f]{32}$/.test(jeton)) jeton = randomBytes(16).toString('hex');
  const comptes = voterSondage(empreinteCle('sondage', jeton), r.data.options, r.data.suggestion);
  const rep = reponse({ ok: true, themes: comptes }, 201);
  rep.cookies.set(COOKIE_VOTANT, jeton, { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', path: '/', maxAge: 180 * 24 * 3600 });
  return rep;
}

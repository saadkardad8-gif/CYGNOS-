import { NextRequest, NextResponse } from 'next/server';
import { erreur, lireJson, origineOk } from '@/lib/api';
import { cleDonneesOk } from '@/lib/chiffrement';
import { COOKIE_ISGA, creerJetonIsga, emailIsga, optionsCookieIsga, sessionIsgaPossible, verifierCode } from '@/lib/isga';
import { ipDe, limiter } from '@/lib/limite';

export const runtime = 'nodejs';

/** Étape 2 : vérifie le code. Réponse identique que l'adresse ait reçu un code ou non. */
export async function POST(req: NextRequest) {
  if (!origineOk(req)) return erreur('Requête refusée : origine non autorisée.', 403);
  if (!cleDonneesOk() || !sessionIsgaPossible()) return erreur('La connexion par e-mail n’est pas encore activée sur ce site.', 503);
  if (!limiter('isga:verif:' + ipDe(req), 30, 15 * 60_000).ok) return erreur('Trop de tentatives. Réessayez dans quelques minutes.', 429);
  const corps = await lireJson(req);
  if (!corps || typeof corps !== 'object') return erreur('Le formulaire est illisible. Rechargez la page et réessayez.');
  const c = corps as { email?: unknown; code?: unknown };
  const email = emailIsga(c.email);
  if (!email || typeof c.code !== 'string') return erreur('Code incorrect ou expiré.', 400);
  const r = verifierCode(email, c.code.slice(0, 20));
  if (r === 'expire') return erreur('Ce code a expiré. Demandez-en un nouveau.', 400, { expire: true });
  if (r === 'bloque') return erreur('Trop d’essais avec ce code. Demandez-en un nouveau.', 429, { expire: true });
  if (r !== 'ok') return erreur('Code incorrect ou expiré.', 400);
  const res = NextResponse.json({ ok: true, email }, { headers: { 'Cache-Control': 'no-store' } });
  res.cookies.set(COOKIE_ISGA, creerJetonIsga(email), optionsCookieIsga());
  return res;
}

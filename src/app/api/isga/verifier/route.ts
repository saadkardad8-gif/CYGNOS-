import { NextRequest, NextResponse } from 'next/server';
import { erreur, lireJson, origineOk } from '@/lib/api';
import { cleDonneesOk } from '@/lib/chiffrement';
import { COOKIE_ISGA, creerJetonIsga, emailIsga, optionsCookieIsga, sessionIsgaPossible, verifierCode } from '@/lib/isga';
import { ipDe, limiter } from '@/lib/limite';
import { otpPhpActif, phpVerifier } from '@/lib/otp-php';

export const runtime = 'nodejs';

/** Étape 2 : vérifie le code (par le backend PHP si OTP_API_SECRET est défini, sinon en local) puis ouvre la session. Réponse identique que l'adresse ait reçu un code ou non. */
export async function POST(req: NextRequest) {
  if (!origineOk(req)) return erreur('Requête refusée : origine non autorisée.', 403);
  const php = otpPhpActif();
  if (php ? !sessionIsgaPossible() : (!cleDonneesOk() || !sessionIsgaPossible())) return erreur('La connexion par e-mail n’est pas encore activée sur ce site.', 503);
  const ip = ipDe(req);
  if (!limiter('isga:verif:' + ip, 30, 15 * 60_000).ok) return erreur('Trop de tentatives. Réessayez dans quelques minutes.', 429);
  const corps = await lireJson(req);
  if (!corps || typeof corps !== 'object') return erreur('Le formulaire est illisible. Rechargez la page et réessayez.');
  const c = corps as { email?: unknown; code?: unknown };
  const email = emailIsga(c.email);
  if (!email || typeof c.code !== 'string') return erreur('Code incorrect ou expiré.', 400);
  const code = c.code.slice(0, 20);

  let resultat: 'ok' | 'invalide' | 'expire' | 'bloque';
  if (php) {
    const r = await phpVerifier(email, code, ip);
    if (!r) return erreur('Le serveur de vérification est injoignable pour le moment. Réessayez dans un instant.', 503);
    if (r.statut === 200 && r.corps.ok === true) resultat = 'ok';
    else if (r.corps.code === 'expire') resultat = 'expire';
    else if (r.corps.code === 'trop') resultat = 'bloque';
    else if (r.corps.code === 'invalide' || r.corps.code === 'email') resultat = 'invalide';
    else return erreur('La vérification est momentanément indisponible. Réessayez dans un instant.', 503);
  } else {
    resultat = verifierCode(email, code);
  }

  if (resultat === 'expire') return erreur('Ce code a expiré. Demandez-en un nouveau.', 400, { expire: true });
  if (resultat === 'bloque') return erreur('Trop d’essais avec ce code. Demandez-en un nouveau.', 429, { expire: true });
  if (resultat !== 'ok') return erreur('Code incorrect ou expiré.', 400);
  const res = NextResponse.json({ ok: true, email }, { headers: { 'Cache-Control': 'no-store' } });
  res.cookies.set(COOKIE_ISGA, creerJetonIsga(email), optionsCookieIsga());
  return res;
}

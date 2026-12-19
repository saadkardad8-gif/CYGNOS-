import { NextRequest } from 'next/server';
import { erreur, lireJson, origineOk, reponse } from '@/lib/api';
import { cleDonneesOk } from '@/lib/chiffrement';
import { courrielConfigure, envoyerCodeIsga } from '@/lib/courriel';
import { annulerCode, creerCode, emailIsga, sessionIsgaPossible, VALIDITE_MS } from '@/lib/isga';
import { ipDe } from '@/lib/limite';

export const runtime = 'nodejs';

/** Étape 1 : envoie un code à 6 chiffres à l'adresse @edu.isga.ma. Le code n'est jamais renvoyé dans la réponse. */
export async function POST(req: NextRequest) {
  if (!origineOk(req)) return erreur('Requête refusée : origine non autorisée.', 403);
  if (!cleDonneesOk() || !sessionIsgaPossible() || !courrielConfigure()) {
    return erreur('La connexion par e-mail n’est pas encore activée sur ce site. Utilisez la connexion de secours ci-dessous.', 503);
  }
  const corps = await lireJson(req);
  if (!corps || typeof corps !== 'object') return erreur('Le formulaire est illisible. Rechargez la page et réessayez.');
  const c = corps as { email?: unknown; site?: unknown };
  const message = 'Un code de vérification a été envoyé à votre adresse email universitaire.';
  if (typeof c.site === 'string' && c.site) return reponse({ ok: true, message }); // champ piège rempli : robot
  const email = emailIsga(c.email);
  if (!email) return erreur('Utilisez votre adresse e-mail universitaire qui se termine par @edu.isga.ma.');

  const r = creerCode(email, ipDe(req));
  if (!r.ok) {
    if (r.raison === 'attente') return reponse({ erreur: `Patientez ${r.secondes} secondes avant de demander un nouveau code.`, secondes: r.secondes }, 429);
    return reponse({ erreur: 'Trop de demandes. Réessayez dans quelques minutes.', secondes: r.secondes }, 429);
  }
  const envoye = await envoyerCodeIsga(email, r.code, VALIDITE_MS / 60000);
  if (!envoye) {
    annulerCode(r.id);
    return erreur('Impossible d’envoyer l’e-mail pour le moment. Réessayez dans un instant ou utilisez la connexion de secours.', 502);
  }
  return reponse({ ok: true, message, secondes: 60 });
}

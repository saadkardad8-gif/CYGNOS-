import { NextRequest } from 'next/server';
import { erreur, lireJson, origineOk, reponse } from '@/lib/api';
import { cleDonneesOk } from '@/lib/chiffrement';
import { courrielConfigure, envoyerCodeIsga } from '@/lib/courriel';
import { annulerCode, creerCode, emailIsga, sessionIsgaPossible, VALIDITE_MS } from '@/lib/isga';
import { ipDe, limiter } from '@/lib/limite';
import { otpPhpActif, phpEnvoyer } from '@/lib/otp-php';

export const runtime = 'nodejs';
const MESSAGE = 'Un code de vérification a été envoyé à votre adresse email universitaire.';

/** Étape 1 : envoie un code à 6 chiffres à l'adresse @edu.isga.ma. Le code n'est jamais renvoyé dans la réponse.
 *  Si OTP_API_SECRET est défini, c'est le backend PHP (PHPMailer) qui génère et envoie le code ; sinon, l'envoi se fait par l'API Brevo. */
export async function POST(req: NextRequest) {
  if (!origineOk(req)) return erreur('Requête refusée : origine non autorisée.', 403);
  const php = otpPhpActif();
  if (php ? !sessionIsgaPossible() : (!cleDonneesOk() || !sessionIsgaPossible() || !courrielConfigure())) {
    return erreur('La connexion par e-mail n’est pas encore activée sur ce site. Utilisez la connexion de secours ci-dessous.', 503);
  }
  const corps = await lireJson(req);
  if (!corps || typeof corps !== 'object') return erreur('Le formulaire est illisible. Rechargez la page et réessayez.');
  const c = corps as { email?: unknown; site?: unknown };
  if (typeof c.site === 'string' && c.site) return reponse({ ok: true, message: MESSAGE }); // champ piège rempli : robot
  const email = emailIsga(c.email);
  if (!email) return erreur('Utilisez votre adresse e-mail universitaire qui se termine par @edu.isga.ma.');
  const ip = ipDe(req);

  if (php) {
    if (!limiter('isga:php:ip:' + ip, 10, 15 * 60_000).ok || !limiter('isga:php:global', 200, 60 * 60_000).ok) return erreur('Trop de demandes. Réessayez dans quelques minutes.', 429);
    const r = await phpEnvoyer(email, ip);
    if (!r) return erreur('Le serveur d’envoi des codes est injoignable pour le moment. Réessayez dans un instant ou utilisez la connexion de secours.', 503);
    if (r.statut === 200 && r.corps.ok === true) return reponse({ ok: true, message: MESSAGE, secondes: r.corps.secondes ?? 60 });
    if (r.corps.code === 'attente') return reponse({ erreur: `Patientez ${r.corps.secondes ?? 60} secondes avant de demander un nouveau code.`, secondes: r.corps.secondes ?? 60 }, 429);
    if (r.corps.code === 'trop') return reponse({ erreur: 'Trop de demandes. Réessayez dans quelques minutes.', secondes: 900 }, 429);
    if (r.corps.code === 'email') return erreur('Utilisez votre adresse e-mail universitaire qui se termine par @edu.isga.ma.');
    console.error(`[isga] le backend PHP a refusé l'envoi (HTTP ${r.statut}, ${r.corps.code ?? 'sans code'}).`);
    return erreur('Impossible d’envoyer l’e-mail pour le moment. Réessayez dans un instant ou utilisez la connexion de secours.', 502);
  }

  const r = creerCode(email, ip);
  if (!r.ok) {
    if (r.raison === 'attente') return reponse({ erreur: `Patientez ${r.secondes} secondes avant de demander un nouveau code.`, secondes: r.secondes }, 429);
    return reponse({ erreur: 'Trop de demandes. Réessayez dans quelques minutes.', secondes: r.secondes }, 429);
  }
  const envoye = await envoyerCodeIsga(email, r.code, VALIDITE_MS / 60000);
  if (!envoye) {
    annulerCode(r.id);
    return erreur('Impossible d’envoyer l’e-mail pour le moment. Réessayez dans un instant ou utilisez la connexion de secours.', 502);
  }
  return reponse({ ok: true, message: MESSAGE, secondes: 60 });
}

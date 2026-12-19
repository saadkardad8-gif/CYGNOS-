// E-mails de confirmation (facultatifs). Envoi par l'API HTTPS de Brevo : le SMTP est bloqué sur l'offre d'essai de Railway.
// Sans BREVO_API_KEY et COURRIEL_EXPEDITEUR, rien n'est envoyé. Une erreur d'envoi ne fait jamais échouer le formulaire.
import { limiter } from './limite';

const API = 'https://api.brevo.com/v3/smtp/email';
const JOUR = 24 * 60 * 60 * 1000;

const propre = (v: string, max: number) => v.replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);

export const courrielConfigure = () => !!(process.env.BREVO_API_KEY && process.env.COURRIEL_EXPEDITEUR);

/** Envoie l'e-mail ; renvoie true seulement si le service l'a accepté. */
async function envoyerEtat(email: string, nom: string, sujet: string, texte: string): Promise<boolean> {
  try {
    if (!courrielConfigure()) return false;
    // Plafonds : pas plus de 100 e-mails par jour au total, ni 2 par jour vers la même adresse (le formulaire est public).
    if (!limiter('courriel:jour', 100, JOUR).ok) return false;
    if (!limiter('courriel:' + email.toLowerCase(), 2, JOUR).ok) return false;
    const reponse = propre(process.env.COURRIEL_REPONSE ?? '', 120);
    const res = await fetch(API, {
      method: 'POST',
      headers: { 'api-key': process.env.BREVO_API_KEY as string, 'content-type': 'application/json', accept: 'application/json' },
      body: JSON.stringify({
        sender: { name: 'Club CYGNOS', email: process.env.COURRIEL_EXPEDITEUR },
        to: [{ email, name: propre(nom, 80) || email }],
        ...(reponse ? { replyTo: { email: reponse } } : {}),
        subject: sujet,
        textContent: texte
      }),
      signal: AbortSignal.timeout(8000)
    });
    if (!res.ok) { console.error(`[courriel] envoi refusé (HTTP ${res.status}).`); return false; }
    return true;
  } catch (e) {
    console.error('[courriel] envoi impossible :', e instanceof Error ? e.name : 'erreur inconnue');
    return false;
  }
}
async function envoyer(email: string, nom: string, sujet: string, texte: string): Promise<void> { await envoyerEtat(email, nom, sujet, texte); }

/** Message de bienvenue écrit par le bureau (texte déjà construit par bienvenue.ts). */
export const envoyerBienvenue = (email: string, nom: string, sujet: string, texte: string) => envoyerEtat(email, nom, sujet, texte);

const SIGNATURE = '\n\nCeci est un message automatique.\nClub CYGNOS – Club de cybersécurité de l’ISGA';

export function confirmerContact(nom: string, email: string, sujet: string): Promise<void> {
  return envoyer(email, nom, 'CYGNOS : nous avons bien reçu votre message',
    `Bonjour ${propre(nom, 80)},\n\nNous avons bien reçu votre message « ${propre(sujet, 120)} ». Le bureau du club vous répondra dès que possible.${SIGNATURE}`);
}

export function confirmerCandidature(nom: string, email: string): Promise<void> {
  return envoyer(email, nom, 'CYGNOS : votre candidature est bien reçue',
    `Bonjour ${propre(nom, 80)},\n\nVotre candidature au club CYGNOS a bien été enregistrée. Le bureau l’étudie et vous répondra par e-mail.\n\nSi vous n’êtes pas à l’origine de cette candidature, ignorez simplement ce message.${SIGNATURE}`);
}

export function confirmerNewsletter(email: string, lienConfirmer: string, lienDesinscrire: string): Promise<void> {
  return envoyer(email, email, 'CYGNOS : confirmez votre inscription à la newsletter',
    `Bonjour,\n\nVous avez demandé à recevoir les prochaines activités et actualités du club CYGNOS. Pour confirmer votre inscription, ouvrez ce lien :\n${lienConfirmer}\n\nSi vous n’êtes pas à l’origine de cette demande, ignorez simplement ce message : sans confirmation, votre adresse sera effacée.\nPour ne plus rien recevoir : ${lienDesinscrire}${SIGNATURE}`);
}

export function dejaInscritNewsletter(email: string, lienDesinscrire: string): Promise<void> {
  return envoyer(email, email, 'CYGNOS : vous êtes déjà inscrit(e) à la newsletter',
    `Bonjour,\n\nCette adresse est déjà inscrite à la newsletter du club CYGNOS : vous n’avez rien à faire.\nPour ne plus rien recevoir : ${lienDesinscrire}${SIGNATURE}`);
}

export function confirmerInscriptionEvenement(nom: string, email: string, titre: string, date: string, lieu: string): Promise<void> {
  const quand = date ? new Date(date + 'T00:00:00Z').toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }) : 'date à confirmer';
  return envoyer(email, nom, 'CYGNOS : votre inscription est enregistrée',
    `Bonjour ${propre(nom, 80)},\n\nVotre inscription à « ${propre(titre, 120)} » est enregistrée.\nQuand : ${quand}${lieu ? `\nOù : ${propre(lieu, 80)}` : ''}\n\nUn empêchement ? Écrivez-nous depuis le formulaire de contact du site pour libérer votre place.${SIGNATURE}`);
}

/** Code de connexion ISGA. Pas de plafond « 2 par jour » ici (c'est isga.ts qui limite) ; un plafond global protège le quota Brevo. */
export async function envoyerCodeIsga(email: string, code: string, validiteMin: number): Promise<boolean> {
  try {
    if (!courrielConfigure()) return false;
    if (!limiter('courriel:isga:jour', 250, JOUR).ok) return false;
    const logo = (process.env.SITE_URL || 'https://cygnos-production.up.railway.app').replace(/\/+$/, '') + '/icons/apple-touch-icon.png';
    const texte = `Votre code de connexion CYGNOS : ${code}\n\nIl est valable ${validiteMin} minutes et ne peut servir qu'une fois.\nSi vous n'êtes pas à l'origine de cette demande, ignorez ce message : personne ne peut se connecter sans ce code.\n\nClub CYGNOS – Club de cybersécurité de l’ISGA`;
    const html = `<!doctype html><html lang="fr"><body style="margin:0;padding:0;background:#070c18;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#070c18;padding:28px 12px;"><tr><td align="center">
<table role="presentation" width="480" cellpadding="0" cellspacing="0" style="max-width:480px;width:100%;background:#0c1526;border:1px solid #1e2c47;font-family:Arial,Helvetica,sans-serif;color:#eaf1fb;">
<tr><td align="center" style="padding:28px 28px 8px;"><img src="${logo}" width="64" height="64" alt="CYGNOS" style="display:block;border:0;"></td></tr>
<tr><td align="center" style="padding:6px 28px 0;font-size:22px;font-weight:bold;letter-spacing:2px;color:#9BEA45;">CYGNOS</td></tr>
<tr><td style="padding:18px 28px 4px;font-size:16px;line-height:1.5;">Voici votre code de connexion :</td></tr>
<tr><td align="center" style="padding:10px 28px 18px;"><div style="display:inline-block;background:#070c18;border:1px solid #9BEA45;padding:14px 22px;font:bold 34px 'Courier New',monospace;letter-spacing:10px;color:#9BEA45;">${code}</div></td></tr>
<tr><td style="padding:0 28px 8px;font-size:14px;line-height:1.5;color:#9db0cd;">Il est valable <b style="color:#eaf1fb;">${validiteMin} minutes</b> et ne peut servir qu'une fois.</td></tr>
<tr><td style="padding:8px 28px 28px;font-size:13px;line-height:1.5;color:#9db0cd;">Vous n'avez rien demandé ? Ignorez ce message : sans ce code, personne ne peut se connecter.<br><br>Club CYGNOS – Club de cybersécurité de l’ISGA</td></tr>
</table></td></tr></table></body></html>`;
    const res = await fetch(API, {
      method: 'POST',
      headers: { 'api-key': process.env.BREVO_API_KEY as string, 'content-type': 'application/json', accept: 'application/json' },
      body: JSON.stringify({ sender: { name: 'Club CYGNOS', email: process.env.COURRIEL_EXPEDITEUR }, to: [{ email }], subject: 'CYGNOS – Votre code de connexion', htmlContent: html, textContent: texte }),
      signal: AbortSignal.timeout(10000)
    });
    if (!res.ok) { console.error(`[isga] envoi du code refusé (HTTP ${res.status}).`); return false; }
    return true;
  } catch (e) {
    console.error('[isga] envoi du code impossible :', e instanceof Error ? e.name : 'erreur inconnue');
    return false;
  }
}

// E-mails de confirmation (facultatifs). Envoi par l'API HTTPS de Brevo : le SMTP est bloqué sur l'offre d'essai de Railway.
// Sans BREVO_API_KEY et COURRIEL_EXPEDITEUR, rien n'est envoyé. Une erreur d'envoi ne fait jamais échouer le formulaire.
import { limiter } from './limite';

const API = 'https://api.brevo.com/v3/smtp/email';
const JOUR = 24 * 60 * 60 * 1000;

const propre = (v: string, max: number) => v.replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);

export const courrielConfigure = () => !!(process.env.BREVO_API_KEY && process.env.COURRIEL_EXPEDITEUR);

async function envoyer(email: string, nom: string, sujet: string, texte: string, parAdresse = { cle: 'courriel:', max: 2 }): Promise<void> {
  try {
    if (!courrielConfigure()) return;
    // Plafonds : pas plus de 100 e-mails par jour au total, ni 2 par jour vers la même adresse (le formulaire est public).
    if (!limiter('courriel:jour', 100, JOUR).ok) return;
    if (!limiter(parAdresse.cle + email.toLowerCase(), parAdresse.max, JOUR).ok) return;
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
    if (!res.ok) console.error(`[courriel] envoi refusé (HTTP ${res.status}).`);
  } catch (e) {
    console.error('[courriel] envoi impossible :', e instanceof Error ? e.name : 'erreur inconnue');
  }
}

const SIGNATURE = '\n\nCeci est un message automatique.\nClub CYGNOS – Club de cybersécurité de l’ISGA';

export function confirmerContact(nom: string, email: string, sujet: string): Promise<void> {
  return envoyer(email, nom, 'CYGNOS : nous avons bien reçu votre message',
    `Bonjour ${propre(nom, 80)},\n\nNous avons bien reçu votre message « ${propre(sujet, 120)} ». Le bureau du club vous répondra dès que possible.${SIGNATURE}`);
}

export function confirmerCandidature(nom: string, email: string): Promise<void> {
  return envoyer(email, nom, 'CYGNOS : votre candidature est bien reçue',
    `Bonjour ${propre(nom, 80)},\n\nVotre candidature au club CYGNOS a bien été enregistrée. Le bureau l’étudie et vous répondra par e-mail.\n\nSi vous n’êtes pas à l’origine de cette candidature, ignorez simplement ce message.${SIGNATURE}`);
}

/** « Chrome sur Windows » à partir de l'en-tête User-Agent, sans bibliothèque. */
export function decrireAppareil(ua: string): string {
  const navigateur = /Edg\//.test(ua) ? 'Edge' : /OPR\/|Opera/.test(ua) ? 'Opera' : /Firefox\//.test(ua) ? 'Firefox' : /Chrome\/|CriOS/.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari' : 'Navigateur inconnu';
  const systeme = /iPhone|iPad/.test(ua) ? 'iOS' : /Android/.test(ua) ? 'Android' : /Windows/.test(ua) ? 'Windows' : /Mac OS X|Macintosh/.test(ua) ? 'macOS' : /Linux/.test(ua) ? 'Linux' : 'système inconnu';
  return `${navigateur} sur ${systeme}`;
}

/** Alerte envoyée au propriétaire du compte quand l'espace administration est ouvert depuis un appareil inconnu. */
export function alerterNouvelAppareil(email: string, nom: string, appareil: string, ip: string): Promise<void> {
  const quand = new Date().toLocaleString('fr-FR', { timeZone: 'Africa/Casablanca', dateStyle: 'full', timeStyle: 'short' });
  return envoyer(email, nom, 'CYGNOS : nouvelle connexion à l’espace administration',
    `Bonjour ${propre(nom, 80)},\n\nVotre compte vient d’être utilisé pour ouvrir l’espace administration de CYGNOS depuis un appareil que nous ne connaissons pas.\n\nQuand : ${quand} (heure du Maroc)\nAppareil : ${propre(appareil, 60)}\nAdresse IP : ${propre(ip, 64)}\n\nSi c’est vous, vous pouvez ignorer ce message.\n\nSi ce n’est pas vous :\n1. Changez tout de suite votre mot de passe (Mon compte).\n2. Appuyez sur « Déconnecter mes autres appareils ».\n3. Prévenez le webmaster.${SIGNATURE}`,
    { cle: 'courriel-alerte:', max: 10 });
}

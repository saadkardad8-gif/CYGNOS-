// Réglages des clés d'accès (WebAuthn). Fichier réservé au serveur.
// Une clé d'accès est liée au NOM DE DOMAINE du site : elle fonctionne sur l'adresse définie par SITE_URL (ou WEBAUTHN_ORIGIN) et sur aucune autre.
// Si le site change de domaine, les clés doivent être recréées.
import { SITE_URL } from './data';

export function reglagesWebauthn(): { rpID: string; origin: string; rpName: string } {
  const origine = new URL(process.env.WEBAUTHN_ORIGIN?.trim() || SITE_URL);
  return { rpID: process.env.WEBAUTHN_RP_ID?.trim() || origine.hostname, origin: origine.origin, rpName: 'CYGNOS – Club de cybersécurité de l’ISGA' };
}

/** Nom affiché pour une clé : texte brut, sans caractères de contrôle, 40 caractères au plus. */
export function nomCleValide(brut: unknown): string {
  const texte = typeof brut === 'string' ? brut.replace(/[\u0000-\u001f\u007f<>]/g, '').trim().slice(0, 40) : '';
  return texte || 'Ma clé d’accès';
}

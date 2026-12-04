// Double authentification par application (TOTP, RFC 6238) : compatible Google Authenticator, Microsoft Authenticator, Aegis, etc.
// Implémentation locale avec node:crypto, sans dépendance supplémentaire.
import { createHmac, randomBytes, randomInt, timingSafeEqual } from 'node:crypto';

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
const PAS_SECONDES = 30;
const CHIFFRES = 6;

export function base32Encoder(donnees: Buffer): string {
  let bits = 0, valeur = 0, sortie = '';
  for (const octet of donnees) {
    valeur = (valeur << 8) | octet; bits += 8;
    while (bits >= 5) { sortie += ALPHABET[(valeur >>> (bits - 5)) & 31]; bits -= 5; }
  }
  if (bits > 0) sortie += ALPHABET[(valeur << (5 - bits)) & 31];
  return sortie;
}
export function base32Decoder(texte: string): Buffer {
  let bits = 0, valeur = 0;
  const octets: number[] = [];
  for (const c of texte.replace(/[\s=-]/g, '').toUpperCase()) {
    const i = ALPHABET.indexOf(c);
    if (i < 0) throw new Error('Secret TOTP invalide.');
    valeur = (valeur << 5) | i; bits += 5;
    if (bits >= 8) { octets.push((valeur >>> (bits - 8)) & 255); bits -= 8; }
  }
  return Buffer.from(octets);
}

/** Nouveau secret de 160 bits, en base32 (32 caractères). */
export const genererSecretTotp = () => base32Encoder(randomBytes(20));

export function codePourPas(secret: string, pas: number): string {
  const compteur = Buffer.alloc(8);
  compteur.writeBigUInt64BE(BigInt(pas));
  const h = createHmac('sha1', base32Decoder(secret)).update(compteur).digest();
  const decalage = h[h.length - 1] & 15;
  const nombre = ((h[decalage] & 127) << 24) | (h[decalage + 1] << 16) | (h[decalage + 2] << 8) | h[decalage + 3];
  return String(nombre % 10 ** CHIFFRES).padStart(CHIFFRES, '0');
}
export const pasCourant = (maintenantMs = Date.now()) => Math.floor(maintenantMs / 1000 / PAS_SECONDES);

/**
 * Vérifie un code à 6 chiffres avec une tolérance d'un pas (30 s) avant et après, pour l'horloge du téléphone.
 * Renvoie le pas accepté, ou null. L'appelant doit refuser un pas inférieur ou égal au dernier accepté (anti-rejeu).
 */
export function verifierCodeTotp(secret: string, saisi: string, dernierPas = 0, maintenantMs = Date.now()): number | null {
  const code = saisi.replace(/\s/g, '');
  if (!/^\d{6}$/.test(code)) return null;
  const courant = pasCourant(maintenantMs);
  let accepte: number | null = null;
  for (const pas of [courant - 1, courant, courant + 1]) {
    const attendu = Buffer.from(codePourPas(secret, pas));
    // On teste les trois pas sans s'arrêter au premier : la durée ne dépend pas du résultat.
    if (timingSafeEqual(attendu, Buffer.from(code)) && pas > dernierPas && (accepte === null || pas > accepte)) accepte = pas;
  }
  return accepte;
}

export const urlOtpauth = (identifiant: string, secret: string) =>
  `otpauth://totp/${encodeURIComponent('CYGNOS')}:${encodeURIComponent(identifiant)}?secret=${secret}&issuer=${encodeURIComponent('CYGNOS')}&algorithm=SHA1&digits=${CHIFFRES}&period=${PAS_SECONDES}`;

/** Codes de secours à usage unique, de la forme ABCD-2345 (alphabet sans caractères ambigus). */
const ALPHABET_SECOURS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export function genererCodesSecours(n = 8): string[] {
  const un = () => Array.from({ length: 4 }, () => ALPHABET_SECOURS[randomInt(ALPHABET_SECOURS.length)]).join('');
  return Array.from({ length: n }, () => `${un()}-${un()}`);
}
export const normaliserCodeSecours = (saisi: string) => saisi.replace(/[\s-]/g, '').toUpperCase();
/** Vrai si la saisie ressemble à un code de secours (8 caractères) et non à un code TOTP (6 chiffres). */
export const ressembleCodeSecours = (saisi: string) => /^[A-Z2-9]{8}$/.test(normaliserCodeSecours(saisi));

// Chiffrement des données personnelles et signature du journal de sécurité.
// Une seule clé maître (DATA_KEY, 64 caractères hexadécimaux, dans .env.local) dont on dérive
// des clés distinctes pour chaque usage (HKDF) : chiffrement, index e-mail, journal, adresses IP.
import { createCipheriv, createDecipheriv, createHmac, hkdfSync, randomBytes } from 'node:crypto';

const FORMAT = /^[0-9a-f]{64}$/i;
const memo = new Map<string, Buffer>();

/** Vrai si la clé maître est présente et bien formée. */
export const cleDonneesOk = () => FORMAT.test(process.env.DATA_KEY ?? '');

function sousCle(usage: string): Buffer {
  const hex = process.env.DATA_KEY ?? '';
  if (!FORMAT.test(hex)) {
    throw new Error('DATA_KEY absente ou invalide dans .env.local. Lancez « npm run setup » pour la créer (64 caractères hexadécimaux).');
  }
  const cle = `${hex.slice(0, 8)}:${usage}`;
  let k = memo.get(cle);
  if (!k) {
    k = Buffer.from(hkdfSync('sha256', Buffer.from(hex, 'hex'), Buffer.alloc(0), `cygnos:${usage}`, 32));
    memo.set(cle, k);
  }
  return k;
}

/**
 * AES-256-GCM. `contexte` (table.colonne.id de la ligne) est authentifié avec le message :
 * un texte chiffré copié dans une autre ligne ou une autre colonne est rejeté au déchiffrement.
 * Format stocké : v1.<iv>.<étiquette>.<texte chiffré> (base64url).
 */
export function chiffrer(clair: string, contexte: string): string {
  const iv = randomBytes(12);
  const c = createCipheriv('aes-256-gcm', sousCle('chiffrement'), iv);
  c.setAAD(Buffer.from(contexte));
  const texte = Buffer.concat([c.update(clair, 'utf8'), c.final()]);
  return ['v1', iv.toString('base64url'), c.getAuthTag().toString('base64url'), texte.toString('base64url')].join('.');
}
export function dechiffrer(stocke: string, contexte: string): string {
  const [version, iv, etiquette, texte] = stocke.split('.');
  if (version !== 'v1' || !iv || !etiquette || texte === undefined) throw new Error('Donnée chiffrée illisible.');
  const d = createDecipheriv('aes-256-gcm', sousCle('chiffrement'), Buffer.from(iv, 'base64url'));
  d.setAAD(Buffer.from(contexte));
  d.setAuthTag(Buffer.from(etiquette, 'base64url'));
  return Buffer.concat([d.update(Buffer.from(texte, 'base64url')), d.final()]).toString('utf8');
}

/** Empreinte à clé de l'e-mail : permet de détecter les doublons sans stocker l'e-mail en clair. */
export const indexEmail = (email: string) =>
  createHmac('sha256', sousCle('index-email')).update(email.normalize('NFKC').trim().toLowerCase()).digest('hex');

/** Empreinte à clé d'une adresse IP ou d'un identifiant (journal et blocage) : jamais la valeur brute. */
export const empreinteCle = (nature: string, valeur: string) =>
  createHmac('sha256', sousCle('cle-court-terme')).update(`${nature}:${valeur.trim().toLowerCase()}`).digest('hex').slice(0, 32);

/** Signature d'une ligne du journal, chaînée à la précédente. */
export const signerJournal = (champs: (string | number)[]) =>
  createHmac('sha256', sousCle('journal')).update(champs.join('|')).digest('hex');

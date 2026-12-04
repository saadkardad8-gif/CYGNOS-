import { createHmac, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { cookies } from 'next/headers';
import { cleDonneesOk } from './chiffrement';
import { compteAdminExiste, compterComptesAdmin, lireCompteAdminParIdentifiant } from './db';

export const COOKIE_SESSION = 'cygnos_session';
const DUREE_SECONDES = 8 * 3600;

const secret = () => { const s = process.env.SESSION_SECRET; return s && s.length >= 32 ? s : null; };
const motDePasseAdmin = () => { const p = process.env.ADMIN_PASSWORD; return p && p.length >= 10 ? p : null; };

/** Vrai si l’administration est configurée (mot de passe et clé de session présents dans .env.local). */
export const adminConfigure = () => !!secret() && cleDonneesOk() && (!!motDePasseAdmin() || compterComptesAdmin() > 0);
export const comptesIndividuelsActifs = () => compterComptesAdmin() > 0;

export function verifierMotDePasse(saisi: string): boolean {
  const attendu = motDePasseAdmin();
  if (!attendu) return false;
  const h = (v: string) => createHmac('sha256', 'cygnos-comparaison').update(v).digest();
  return timingSafeEqual(h(saisi), h(attendu)); // durée constante, quelle que soit la longueur
}

function deriveur(mdp: string, sel: string): Promise<Buffer> {
  return new Promise((resolve, reject) => scrypt(mdp, sel, 64, { N: 32768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 }, (err, cle) => err ? reject(err) : resolve(cle as Buffer)));
}
export async function creerEmpreinteMotDePasse(mdp: string) {
  const sel = randomBytes(16).toString('hex');
  const empreinte = (await deriveur(mdp, sel)).toString('hex');
  return { sel, empreinte };
}
export async function verifierCompteAdmin(identifiant: string, mdp: string) {
  const compte = lireCompteAdminParIdentifiant(identifiant.trim());
  if (!compte) {
    await deriveur(mdp || 'invalid-password', 'cygnos-constant-login-salt');
    return null;
  }
  const calculee = await deriveur(mdp, compte.sel);
  const stockee = Buffer.from(compte.empreinte, 'hex');
  if (calculee.length !== stockee.length || !timingSafeEqual(calculee, stockee)) return null;
  return compte;
}

const signer = (donnees: string) => createHmac('sha256', secret() as string).update(donnees).digest('base64url');

export function creerJeton(compteId?: string, bootstrap = false): string {
  const charge = Buffer.from(JSON.stringify({ exp: Math.floor(Date.now() / 1000) + DUREE_SECONDES, n: randomBytes(16).toString('hex'), ...(compteId ? { sub: compteId } : {}), ...(bootstrap ? { bootstrap: true } : {}) })).toString('base64url');
  return `${charge}.${signer(charge)}`;
}
export function jetonValide(jeton?: string | null): boolean {
  if (!jeton || !secret()) return false;
  const [charge, signature] = jeton.split('.');
  if (!charge || !signature) return false;
  const attendue = signer(charge);
  const a = Buffer.from(signature), b = Buffer.from(attendue);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return false;
  try {
    const donnees = JSON.parse(Buffer.from(charge, 'base64url').toString()) as { exp?: number; sub?: string; bootstrap?: boolean };
    if (typeof donnees.exp !== 'number' || donnees.exp <= Date.now() / 1000) return false;
    if (donnees.sub) return compteAdminExiste(donnees.sub);
    return compterComptesAdmin() === 0 || donnees.bootstrap === true;
  } catch { return false; }
}
/** Identité inscrite au journal de sécurité : id du compte, « demarrage » (mot de passe de démarrage) ou « anonyme ». */
export function acteurDuJeton(jeton?: string | null): string {
  if (!jetonValide(jeton)) return 'anonyme';
  try { return (JSON.parse(Buffer.from((jeton as string).split('.')[0], 'base64url').toString()) as { sub?: string }).sub ?? 'demarrage'; } catch { return 'anonyme'; }
}
export const optionsCookie = () => ({
  httpOnly: true, sameSite: 'strict' as const, secure: process.env.NODE_ENV === 'production' && process.env.COOKIE_SECURE !== 'false',
  path: '/', maxAge: DUREE_SECONDES
});
/** Pour les composants serveur (pages). */
export async function sessionAdminValide(): Promise<boolean> {
  return jetonValide((await cookies()).get(COOKIE_SESSION)?.value);
}

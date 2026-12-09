import { createHmac, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { cookies } from 'next/headers';
import { cleDonneesOk } from './chiffrement';
import { compterComptesAdmin, lireCompteAdminParIdentifiant, lireSessionCompte } from './db';
import type { RoleAcces } from './roles';
import { compteAdminAutorise } from './acces';

export const COOKIE_SESSION = 'cygnos_session';
const DUREE_SECONDES = 8 * 3600;
/** « Rester connecté sur cet appareil » : la session dure 14 jours et se renouvelle à chaque visite de l’administration. */
const DUREE_SOUVENIR = 14 * 24 * 3600;

const secret = () => { const s = process.env.SESSION_SECRET; return s && s.length >= 32 ? s : null; };
const motDePasseAdmin = () => { const p = process.env.ADMIN_PASSWORD; return p && p.length >= 10 ? p : null; };

/** Vrai si l’administration est configurée (mot de passe et clé de session présents dans .env.local). */
export const adminConfigure = () => !!secret() && cleDonneesOk() && (!!motDePasseAdmin() || compterComptesAdmin() > 0);
export const comptesIndividuelsActifs = () => compterComptesAdmin() > 0;
/** Double authentification obligatoire pour tous les comptes d'administration (ADMIN_2FA_OBLIGATOIRE=0 la rend facultative en cas de blocage). */
export const doubleAuthObligatoire = () => process.env.ADMIN_2FA_OBLIGATOIRE !== '0';
/** Vrai si ce compte doit d'abord activer sa double authentification avant d'utiliser l'administration. */
export const doubleAuthRequise = (s: { compteId?: string; totpActif?: boolean }) => doubleAuthObligatoire() && !!s.compteId && !s.totpActif;

export function verifierMotDePasse(saisi: string): boolean {
  const attendu = motDePasseAdmin();
  if (!attendu) return false;
  const h = (v: string) => createHmac('sha256', 'cygnos-comparaison').update(v.trim()).digest(); // espaces de copier-coller ignorés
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

/** `version` est la version de session du compte : l'augmenter invalide tous les jetons déjà émis pour ce compte. */
export function creerJeton(compteId?: string, bootstrap = false, version = 0, souvenir = false): string {
  const charge = Buffer.from(JSON.stringify({ exp: Math.floor(Date.now() / 1000) + (souvenir ? DUREE_SOUVENIR : DUREE_SECONDES), n: randomBytes(16).toString('hex'), ...(compteId ? { sub: compteId, v: version } : {}), ...(souvenir ? { r: 1 } : {}), ...(bootstrap ? { bootstrap: true } : {}) })).toString('base64url');
  return `${charge}.${signer(charge)}`;
}
export type Session = { compteId?: string; role: RoleAcces; identifiant: string; souvenir?: boolean; totpActif?: boolean };

/** Lit un jeton de session : signature, expiration, compte toujours existant et version de session à jour. Le rôle vient de la base, jamais du jeton. */
export function lireSession(jeton?: string | null): Session | null {
  if (!jeton || !secret()) return null;
  const [charge, signature] = jeton.split('.');
  if (!charge || !signature) return null;
  const attendue = signer(charge);
  const a = Buffer.from(signature), b = Buffer.from(attendue);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  try {
    const donnees = JSON.parse(Buffer.from(charge, 'base64url').toString()) as { exp?: number; sub?: string; v?: number; r?: number; bootstrap?: boolean };
    if (typeof donnees.exp !== 'number' || donnees.exp <= Date.now() / 1000) return null;
    if (donnees.sub) {
      const compte = lireSessionCompte(donnees.sub);
      if (!compte || !compteAdminAutorise(compte.roleAcces, compte.fonction, compte.identifiant) || compte.versionSession !== (donnees.v ?? 0)) return null;
      return { compteId: donnees.sub, role: compte.roleAcces, identifiant: compte.identifiant, souvenir: donnees.r === 1, totpActif: !!compte.totpActif };
    }
    // Jeton sans compte (session de démarrage) : valable uniquement tant qu’aucun compte personnel n’existe.
    return compterComptesAdmin() === 0 ? { role: 'president', identifiant: 'démarrage' } : null;
  } catch { return null; }
}
export const jetonValide = (jeton?: string | null) => lireSession(jeton) !== null;
/** Identité inscrite au journal de sécurité : id du compte, « demarrage » (mot de passe de démarrage) ou « anonyme ». */
export function acteurDuJeton(jeton?: string | null): string {
  const session = lireSession(jeton);
  return session ? session.compteId ?? 'demarrage' : 'anonyme';
}
export const optionsCookie = (souvenir = false) => ({
  httpOnly: true, sameSite: 'strict' as const, secure: process.env.NODE_ENV === 'production' && process.env.COOKIE_SECURE !== 'false',
  path: '/', maxAge: souvenir ? DUREE_SOUVENIR : DUREE_SECONDES
});
/** Pour les composants serveur (pages). */
export async function sessionAdmin(): Promise<Session | null> {
  return lireSession((await cookies()).get(COOKIE_SESSION)?.value);
}
export const sessionAdminValide = async () => (await sessionAdmin()) !== null;

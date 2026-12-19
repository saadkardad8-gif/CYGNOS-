// Connexion ISGA : un visiteur prouve qu'il possède une adresse @edu.isga.ma en saisissant un code à 6 chiffres reçu par e-mail.
// Même règles que sur le site PHP : code aléatoire stocké uniquement sous forme d'empreinte, valable 5 minutes, à usage unique,
// 5 essais, 60 s entre deux envois, 3 codes par adresse et 10 par connexion Internet toutes les 15 minutes.
import { createHmac, randomBytes, randomInt, scryptSync, timingSafeEqual } from 'node:crypto';
import { db } from './db';
import { indexEmail, empreinteCle } from './chiffrement';
import { limiter } from './limite';

export const COOKIE_ISGA = 'cygnos_isga';
export const DOMAINE_ISGA = '@edu.isga.ma';
export const VALIDITE_MS = 5 * 60_000;
export const ATTENTE_S = 60;
const SESSION_S = 12 * 3600;
const MAX_ESSAIS = 5;
const FENETRE_MS = 15 * 60_000;

/** Adresse normalisée si elle se termine par @edu.isga.ma (casse et espaces ignorés), sinon null. */
export function emailIsga(brut: unknown): string | null {
  if (typeof brut !== 'string') return null;
  const e = brut.normalize('NFKC').trim().toLowerCase();
  if (e.length > 254 || !/^[a-z0-9][a-z0-9._%+-]{0,63}@edu\.isga\.ma$/.test(e)) return null;
  return e;
}

let prete = false;
function table() {
  if (prete) return;
  db().exec(`CREATE TABLE IF NOT EXISTS codes_isga (
    id TEXT PRIMARY KEY, email_idx TEXT NOT NULL, sel TEXT NOT NULL, empreinte TEXT NOT NULL,
    cree_le INTEGER NOT NULL, expire_le INTEGER NOT NULL, essais INTEGER NOT NULL DEFAULT 0, utilise INTEGER NOT NULL DEFAULT 0);
  CREATE INDEX IF NOT EXISTS codes_isga_email ON codes_isga (email_idx, cree_le);`);
  prete = true;
}
const hacher = (code: string, sel: string) => scryptSync(code, sel, 32, { N: 16384, r: 8, p: 1 });

export type ResultatCode = { ok: true; code: string; id: string } | { ok: false; raison: 'attente' | 'trop' | 'ip'; secondes: number };

/** Crée un code pour cette adresse (après les contrôles de fréquence). Le code en clair n'existe que dans la valeur renvoyée. */
export function creerCode(email: string, ip: string): ResultatCode {
  table();
  const d = db(), idx = indexEmail(email), now = Date.now();
  d.prepare('DELETE FROM codes_isga WHERE expire_le < ?').run(now - FENETRE_MS);
  const ipl = limiter('isga:ip:' + empreinteCle('ip', ip), 10, FENETRE_MS);
  if (!ipl.ok) return { ok: false, raison: 'ip', secondes: ipl.secondes };
  const dernier = d.prepare('SELECT cree_le FROM codes_isga WHERE email_idx = ? ORDER BY cree_le DESC LIMIT 1').get(idx) as { cree_le: number } | undefined;
  if (dernier && now - dernier.cree_le < ATTENTE_S * 1000) return { ok: false, raison: 'attente', secondes: Math.ceil((ATTENTE_S * 1000 - (now - dernier.cree_le)) / 1000) };
  const n = (d.prepare('SELECT COUNT(*) AS n FROM codes_isga WHERE email_idx = ? AND cree_le > ?').get(idx, now - FENETRE_MS) as { n: number }).n;
  if (n >= 3) return { ok: false, raison: 'trop', secondes: 15 * 60 };
  const code = String(randomInt(0, 1_000_000)).padStart(6, '0');
  const sel = randomBytes(16).toString('hex'), id = randomBytes(12).toString('hex');
  d.prepare('INSERT INTO codes_isga (id, email_idx, sel, empreinte, cree_le, expire_le) VALUES (?,?,?,?,?,?)')
    .run(id, idx, sel, hacher(code, sel).toString('hex'), now, now + VALIDITE_MS);
  return { ok: true, code, id };
}
/** Retire un code dont l'e-mail n'a pas pu partir (l'envoi raté ne doit pas compter comme une demande). */
export function annulerCode(id: string) { table(); db().prepare('DELETE FROM codes_isga WHERE id = ?').run(id); }

export type Verification = 'ok' | 'invalide' | 'expire' | 'bloque';
/** Vérifie le code saisi. Le dernier code émis pour l'adresse est le seul valable ; il ne sert qu'une fois. */
export function verifierCode(email: string, saisi: string): Verification {
  table();
  const d = db(), idx = indexEmail(email), now = Date.now();
  const l = d.prepare('SELECT id, sel, empreinte, expire_le, essais, utilise FROM codes_isga WHERE email_idx = ? ORDER BY cree_le DESC LIMIT 1')
    .get(idx) as { id: string; sel: string; empreinte: string; expire_le: number; essais: number; utilise: number } | undefined;
  const propre = saisi.replace(/\s+/g, '');
  if (!l || l.utilise) return 'invalide';
  if (l.expire_le < now) return 'expire';
  if (l.essais >= MAX_ESSAIS) return 'bloque';
  // Le compteur monte avant la comparaison : même deux requêtes simultanées ne dépassent pas 5 essais.
  d.prepare('UPDATE codes_isga SET essais = essais + 1 WHERE id = ?').run(l.id);
  const calcule = /^\d{6}$/.test(propre) ? hacher(propre, l.sel) : hacher('x', l.sel);
  const attendu = Buffer.from(l.empreinte, 'hex');
  if (!/^\d{6}$/.test(propre) || calcule.length !== attendu.length || !timingSafeEqual(calcule, attendu)) return l.essais + 1 >= MAX_ESSAIS ? 'bloque' : 'invalide';
  const r = d.prepare('UPDATE codes_isga SET utilise = 1 WHERE id = ? AND utilise = 0').run(l.id);
  return r.changes === 1 ? 'ok' : 'invalide';
}

// ---- Session du visiteur : cookie signé, séparé de celui de l'administration ----
const secret = () => { const s = process.env.SESSION_SECRET; return s && s.length >= 32 ? s : null; };
export const sessionIsgaPossible = () => !!secret();
const signer = (c: string) => createHmac('sha256', (secret() as string) + '|visiteur-isga').update(c).digest('base64url');
export function creerJetonIsga(email: string): string {
  const charge = Buffer.from(JSON.stringify({ e: email, exp: Math.floor(Date.now() / 1000) + SESSION_S, n: randomBytes(8).toString('hex') })).toString('base64url');
  return `${charge}.${signer(charge)}`;
}
export function lireJetonIsga(jeton?: string | null): { email: string } | null {
  if (!jeton || !secret()) return null;
  const [charge, sig] = jeton.split('.');
  if (!charge || !sig) return null;
  const a = Buffer.from(sig), b = Buffer.from(signer(charge));
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  try {
    const d = JSON.parse(Buffer.from(charge, 'base64url').toString()) as { e?: string; exp?: number };
    if (typeof d.exp !== 'number' || d.exp <= Date.now() / 1000 || !emailIsga(d.e)) return null;
    return { email: d.e as string };
  } catch { return null; }
}
export const optionsCookieIsga = () => ({
  httpOnly: true, sameSite: 'strict' as const, secure: process.env.NODE_ENV === 'production' && process.env.COOKIE_SECURE !== 'false', path: '/', maxAge: SESSION_S
});
/** Adresse partiellement masquée pour les journaux : ab***@edu.isga.ma */
export const masquer = (e: string) => e.replace(/^(.{1,2}).*(@.*)$/, '$1***$2');

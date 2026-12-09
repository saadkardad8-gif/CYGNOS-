import { NextRequest, NextResponse } from 'next/server';
import { acteurDuJeton, COOKIE_SESSION, doubleAuthRequise, lireSession, type Session } from './auth';
import { peut, type Permission } from './roles';
import { ajouterAudit } from './db';
import { ipDe } from './limite';
import { alerter } from './alerte';

export const reponse = (donnees: unknown, status = 200) => NextResponse.json(donnees, { status, headers: { 'Cache-Control': 'no-store' } });
export const erreur = (message: string, status = 400, extra: Record<string, unknown> = {}) => reponse({ erreur: message, ...extra }, status);

/** Refuse les requêtes d’écriture venant d’un autre site (protection CSRF en plus du cookie SameSite). */
export function origineOk(req: NextRequest): boolean {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return true;
  // Le navigateur indique lui-même d’où part la requête : tout ce qui ne vient pas de notre propre site est refusé.
  const site = req.headers.get('sec-fetch-site');
  if (site && site !== 'same-origin' && site !== 'none') return false;
  const origine = req.headers.get('origin');
  if (!origine) return true;
  try { return new URL(origine).host === req.headers.get('host'); } catch { return false; }
}
const EXEMPTEES_2FA = ['/api/admin/mon-compte', '/api/admin/moi', '/api/admin/deconnexion', '/api/admin/renouveler'];
/** À appeler en tête de chaque route d’administration : renvoie une réponse d’erreur ou null si tout va bien. */
export function exigerAdmin(req: NextRequest, permission?: Permission): NextResponse | null {
  if (!origineOk(req)) return erreur('Requête refusée : origine non autorisée.', 403);
  const session = lireSession(req.cookies.get(COOKIE_SESSION)?.value);
  if (!session) return erreur('Votre session a expiré. Reconnectez-vous.', 401);
  // Double authentification obligatoire : tant qu'elle n'est pas activée, seul « Mon compte » (pour l'activer) reste accessible.
  if (doubleAuthRequise(session) && !EXEMPTEES_2FA.some(p => req.nextUrl.pathname === p || req.nextUrl.pathname.startsWith(p + '/'))) {
    return erreur('Activez la double authentification dans « Mon compte » pour continuer.', 403, { deuxfa_requise: true });
  }
  if (permission && !peut(session.role, permission)) {
    journaliser(req, 'acces_refuse', permission);
    return erreur('Votre rôle ne permet pas cette action.', 403);
  }
  return null;
}
/** Session de la requête (à appeler après exigerAdmin). */
export const sessionDe = (req: NextRequest): Session | null => lireSession(req.cookies.get(COOKIE_SESSION)?.value);
export async function lireJson(req: NextRequest): Promise<unknown> {
  const limite = 64 * 1024;
  const longueur = Number(req.headers.get('content-length') || 0);
  if (longueur > limite) return null;
  try {
    const texte = await req.text();
    if (new TextEncoder().encode(texte).byteLength > limite) return null;
    return JSON.parse(texte) as unknown;
  } catch { return null; }
}
export type Contexte = { params: Promise<{ id: string }> };

/** Inscrit une action au journal de sécurité. Une panne du journal est signalée dans la console mais ne bloque pas le site. */
export function journaliser(req: NextRequest, action: string, cible = '', acteur?: string) {
  const qui = acteur ?? acteurDuJeton(req.cookies.get(COOKIE_SESSION)?.value);
  try { ajouterAudit(qui, action, cible, ipDe(req)); }
  catch (e) { console.error('[journal de sécurité]', e); }
  alerter(action, qui, cible);
}

import { NextRequest, NextResponse } from 'next/server';
import { acteurDuJeton, COOKIE_SESSION, lireSession, type Session } from './auth';
import { peut, type Permission } from './roles';
import { ajouterAudit } from './db';
import { ipDe } from './limite';
import { alerter } from './alerte';

export const reponse = (donnees: unknown, status = 200) => NextResponse.json(donnees, { status, headers: { 'Cache-Control': 'no-store' } });
export const erreur = (message: string, status = 400, extra: Record<string, unknown> = {}) => reponse({ erreur: message, ...extra }, status);

/** Refuse les requêtes d’écriture venant d’un autre site (protection CSRF en plus du cookie SameSite). */
export function origineOk(req: NextRequest): boolean {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return true;
  const origine = req.headers.get('origin');
  if (!origine) return true;
  try { return new URL(origine).host === req.headers.get('host'); } catch { return false; }
}
/** À appeler en tête de chaque route d’administration : renvoie une réponse d’erreur ou null si tout va bien. */
export function exigerAdmin(req: NextRequest, permission?: Permission, options: { sans2fa?: boolean } = {}): NextResponse | null {
  if (!origineOk(req)) return erreur('Requête refusée : origine non autorisée.', 403);
  const session = lireSession(req.cookies.get(COOKIE_SESSION)?.value);
  if (!session) return erreur('Votre session a expiré. Reconnectez-vous.', 401);
  // Double authentification obligatoire : tant qu'elle n'est pas activée, seules « Mon compte » et ses routes (sans2fa) répondent.
  if (session.compteId && !session.totpActif && !options.sans2fa) return erreur('Activez la double authentification pour continuer.', 403, { deuxfa_requise: true });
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

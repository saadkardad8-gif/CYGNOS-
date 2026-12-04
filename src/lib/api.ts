import { NextRequest, NextResponse } from 'next/server';
import { acteurDuJeton, COOKIE_SESSION, jetonValide } from './auth';
import { ajouterAudit } from './db';
import { ipDe } from './limite';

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
export function exigerAdmin(req: NextRequest): NextResponse | null {
  if (!origineOk(req)) return erreur('Requête refusée : origine non autorisée.', 403);
  if (!jetonValide(req.cookies.get(COOKIE_SESSION)?.value)) return erreur('Votre session a expiré. Reconnectez-vous.', 401);
  return null;
}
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
  try { ajouterAudit(acteur ?? acteurDuJeton(req.cookies.get(COOKIE_SESSION)?.value), action, cible, ipDe(req)); }
  catch (e) { console.error('[journal de sécurité]', e); }
}

import { NextRequest } from 'next/server';
import { z } from 'zod';
import { ajouterAbonnementPush, retirerAbonnementPush } from '@/lib/db';
import { erreur, lireJson, origineOk, reponse } from '@/lib/api';
import { ipDe, limiter } from '@/lib/limite';
import { endpointAutorise, pushDisponible } from '@/lib/push';

export const runtime = 'nodejs';

const base64url = (max: number) => z.string().min(10).max(max).regex(/^[A-Za-z0-9_-]+$/);
const abonnementSchema = z.object({ endpoint: z.string().max(600), keys: z.object({ p256dh: base64url(200), auth: base64url(100) }) });

/** Abonnement aux notifications : aucune donnée personnelle (ni nom ni e-mail), seulement l'adresse technique du navigateur, chiffrée en base. */
export async function POST(req: NextRequest) {
  if (!origineOk(req)) return erreur('Requête refusée : origine non autorisée.', 403);
  if (!pushDisponible()) return erreur('Les notifications ne sont pas disponibles pour le moment.', 503);
  if (!limiter('push:' + ipDe(req), 20, 60 * 60 * 1000).ok) return erreur('Trop de demandes depuis cette connexion. Réessayez plus tard.', 429);
  if (!limiter('push:global', 300, 60 * 60 * 1000).ok) return erreur('Le site reçoit beaucoup de demandes en ce moment. Réessayez dans un moment.', 429);
  const r = abonnementSchema.safeParse(await lireJson(req));
  const endpoint = r.success ? endpointAutorise(r.data.endpoint) : null;
  if (!r.success || !endpoint) return erreur('Abonnement refusé : navigateur non reconnu.', 400);
  const bilan = ajouterAbonnementPush({ endpoint, p256dh: r.data.keys.p256dh, auth: r.data.keys.auth });
  if (bilan === 'plein') return erreur('Le nombre maximal d’abonnés est atteint.', 503);
  return reponse({ ok: true }, 201);
}

/** Désabonnement : le navigateur envoie son adresse technique, la ligne correspondante est supprimée. */
export async function DELETE(req: NextRequest) {
  if (!origineOk(req)) return erreur('Requête refusée : origine non autorisée.', 403);
  if (!limiter('push:' + ipDe(req), 20, 60 * 60 * 1000).ok) return erreur('Trop de demandes depuis cette connexion. Réessayez plus tard.', 429);
  const r = z.object({ endpoint: z.string().max(600) }).safeParse(await lireJson(req));
  const endpoint = r.success ? endpointAutorise(r.data.endpoint) : null;
  if (endpoint) retirerAbonnementPush(endpoint);
  return reponse({ ok: true });
}

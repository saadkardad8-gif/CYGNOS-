import { NextRequest } from 'next/server';
import { COOKIE_SESSION, creerJeton, optionsCookie } from '@/lib/auth';
import { invaliderSessions } from '@/lib/db';
import { erreur, exigerAdmin, journaliser, reponse, sessionDe } from '@/lib/api';

/** Déconnecte tous les autres appareils : la session actuelle est renouvelée, toutes les autres deviennent invalides. */
export async function POST(req: NextRequest) {
  const refus = exigerAdmin(req, undefined, { sans2fa: true }); if (refus) return refus;
  const session = sessionDe(req)!;
  if (!session.compteId) return erreur('Cette session de démarrage n’est liée à aucun compte.', 400);
  const version = invaliderSessions(session.compteId);
  journaliser(req, 'sessions_fermees', session.compteId);
  const res = reponse({ ok: true });
  res.cookies.set(COOKIE_SESSION, creerJeton(session.compteId, false, version, !!session.souvenir), optionsCookie(!!session.souvenir));
  return res;
}

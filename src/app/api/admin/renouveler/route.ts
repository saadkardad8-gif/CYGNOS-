import { NextRequest } from 'next/server';
import { COOKIE_SESSION, creerJeton, optionsCookie } from '@/lib/auth';
import { lireSessionCompte } from '@/lib/db';
import { exigerAdmin, reponse, sessionDe } from '@/lib/api';

/** Pour une session « Rester connecté » : repart pour 14 jours à chaque visite. Sans effet pour une session normale (8 heures). */
export async function POST(req: NextRequest) {
  const refus = exigerAdmin(req, undefined, { sans2fa: true }); if (refus) return refus;
  const session = sessionDe(req)!;
  if (!session.souvenir || !session.compteId) return reponse({ ok: true, renouvelee: false });
  const compte = lireSessionCompte(session.compteId);
  if (!compte) return reponse({ ok: true, renouvelee: false });
  const res = reponse({ ok: true, renouvelee: true });
  res.cookies.set(COOKIE_SESSION, creerJeton(session.compteId, false, compte.versionSession, true), optionsCookie(true));
  return res;
}

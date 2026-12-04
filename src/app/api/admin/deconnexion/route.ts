import { NextRequest } from 'next/server';
import { COOKIE_SESSION, optionsCookie } from '@/lib/auth';
import { erreur, journaliser, origineOk, reponse } from '@/lib/api';

export async function POST(req: NextRequest) {
  if (!origineOk(req)) return erreur('Requête refusée : origine non autorisée.', 403);
  journaliser(req, 'deconnexion');
  const res = reponse({ ok: true });
  res.cookies.set(COOKIE_SESSION, '', { ...optionsCookie(), maxAge: 0 });
  return res;
}

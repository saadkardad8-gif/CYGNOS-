import { NextRequest } from 'next/server';
import { COOKIE_SESSION, optionsCookie } from '@/lib/auth';
import { erreur, origineOk, reponse } from '@/lib/api';

export async function POST(req: NextRequest) {
  if (!origineOk(req)) return erreur('Requête refusée : origine non autorisée.', 403);
  const res = reponse({ ok: true });
  res.cookies.set(COOKIE_SESSION, '', { ...optionsCookie(), maxAge: 0 });
  return res;
}

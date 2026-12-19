import { NextRequest, NextResponse } from 'next/server';
import { erreur, origineOk } from '@/lib/api';
import { COOKIE_ISGA, optionsCookieIsga } from '@/lib/isga';

export const runtime = 'nodejs';

export async function POST(req: NextRequest) {
  if (!origineOk(req)) return erreur('Requête refusée : origine non autorisée.', 403);
  const res = NextResponse.json({ ok: true }, { headers: { 'Cache-Control': 'no-store' } });
  res.cookies.set(COOKIE_ISGA, '', { ...optionsCookieIsga(), maxAge: 0 });
  return res;
}

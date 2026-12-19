import { NextRequest } from 'next/server';
import { reponse } from '@/lib/api';
import { COOKIE_ISGA, lireJetonIsga } from '@/lib/isga';

export const runtime = 'nodejs';

/** Indique si le visiteur est connecté avec une adresse ISGA. */
export async function GET(req: NextRequest) {
  const s = lireJetonIsga(req.cookies.get(COOKIE_ISGA)?.value);
  return reponse(s ? { connecte: true, email: s.email } : { connecte: false });
}

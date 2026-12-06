// TEMPORAIRE : à supprimer après diagnostic. N'expose aucun secret, seulement des oui/non.
import { NextResponse } from 'next/server';
import { etatRotation } from '@/lib/provision';

export const dynamic = 'force-dynamic';
export function GET() {
  return NextResponse.json({ commit: process.env.RAILWAY_GIT_COMMIT_SHA?.slice(0, 7) ?? null, comptes: etatRotation() }, { headers: { 'Cache-Control': 'no-store' } });
}

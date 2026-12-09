import { NextResponse } from 'next/server';
import { db } from '@/lib/db';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Réponse légère « le site et sa base répondent » : utilisée par la page hors ligne pour savoir quand recharger. */
export async function GET() {
  try {
    db().prepare('SELECT 1').get();
    return NextResponse.json({ ok: true }, { headers: { 'Cache-Control': 'no-store' } });
  } catch {
    return NextResponse.json({ ok: false }, { status: 503, headers: { 'Cache-Control': 'no-store', 'Retry-After': '20' } });
  }
}

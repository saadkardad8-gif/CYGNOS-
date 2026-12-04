import { NextRequest, NextResponse } from 'next/server';
import { listerCandidatures, listerEquipe, listerEvenements } from '@/lib/db';
import { exigerAdmin } from '@/lib/api';

export async function GET(req: NextRequest) {
  const refus = exigerAdmin(req); if (refus) return refus;
  const json = JSON.stringify({ exporteLe: new Date().toISOString(), candidatures: listerCandidatures(), evenements: listerEvenements(), equipe: listerEquipe() }, null, 2);
  return new NextResponse(json, { headers: {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Disposition': `attachment; filename="sauvegarde-cygnos-${new Date().toISOString().slice(0, 10)}.json"`,
    'Cache-Control': 'no-store'
  } });
}

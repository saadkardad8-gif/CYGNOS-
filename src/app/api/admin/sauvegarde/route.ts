import { NextRequest, NextResponse } from 'next/server';
import { listerActualites, listerCandidatures, listerDefis, listerEquipe, listerEvenements, listerMessages, listerResolutions, listerRessources, listerConstats } from '@/lib/db';
import { exigerAdmin, journaliser } from '@/lib/api';

export async function GET(req: NextRequest) {
  const refus = exigerAdmin(req, 'parametres'); if (refus) return refus;
  journaliser(req, 'sauvegarde_json');
  const json = JSON.stringify({ exporteLe: new Date().toISOString(), candidatures: listerCandidatures(), evenements: listerEvenements(), equipe: listerEquipe(), actualites: listerActualites(), messages: listerMessages(), defisCtf: listerDefis(), resolutionsCtf: listerResolutions(), ressources: listerRessources(), constatsSecurite: listerConstats() }, null, 2);
  return new NextResponse(json, { headers: {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Disposition': `attachment; filename="sauvegarde-cygnos-${new Date().toISOString().slice(0, 10)}.json"`,
    'Cache-Control': 'no-store'
  } });
}

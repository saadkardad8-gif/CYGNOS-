import { NextRequest } from 'next/server';
import { statistiquesParJour } from '@/lib/db';
import { exigerAdmin, reponse } from '@/lib/api';

/** Visites, inscriptions et candidatures par jour (14 derniers jours). Seulement des totaux : aucune donnée personnelle, donc ouvert à tous les comptes du bureau. */
export async function GET(req: NextRequest) {
  const refus = exigerAdmin(req); if (refus) return refus;
  return reponse(statistiquesParJour(14));
}

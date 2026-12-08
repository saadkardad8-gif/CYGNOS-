import { NextRequest } from 'next/server';
import { listerActualites, listerEquipe, listerEvenements, listerRessources } from '@/lib/db';
import { reponse } from '@/lib/api';
import { avecCors } from '@/lib/vitrine';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// Lecture seule : exactement les contenus que la page d'accueil affiche déjà à tous les visiteurs.
export function GET(req: NextRequest) {
  return avecCors(req, reponse({ actualites: listerActualites(true, 6), evenements: listerEvenements(), equipe: listerEquipe(), ressources: listerRessources() }));
}

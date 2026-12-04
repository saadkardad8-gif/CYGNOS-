import { NextRequest } from 'next/server';
import { creerEvenement, listerEvenements } from '@/lib/db';
import { erreursParChamp, evenementSchema } from '@/lib/validation';
import { exigerAdmin, lireJson, reponse } from '@/lib/api';

export async function GET(req: NextRequest) {
  const refus = exigerAdmin(req, 'evenements'); if (refus) return refus;
  return reponse({ evenements: listerEvenements() });
}
export async function POST(req: NextRequest) {
  const refus = exigerAdmin(req, 'evenements'); if (refus) return refus;
  const r = evenementSchema.safeParse(await lireJson(req));
  if (!r.success) return reponse({ erreur: 'Le formulaire contient des erreurs.', erreurs: erreursParChamp(r.error) }, 400);
  return reponse({ id: creerEvenement(r.data) }, 201);
}

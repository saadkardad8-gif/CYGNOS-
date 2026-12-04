import { NextRequest } from 'next/server';
import { creerMembre, listerEquipe } from '@/lib/db';
import { erreursParChamp, membreSchema } from '@/lib/validation';
import { exigerAdmin, journaliser, lireJson, reponse } from '@/lib/api';

export async function GET(req: NextRequest) {
  const refus = exigerAdmin(req, 'equipe'); if (refus) return refus;
  return reponse({ equipe: listerEquipe() });
}
export async function POST(req: NextRequest) {
  const refus = exigerAdmin(req, 'equipe'); if (refus) return refus;
  const r = membreSchema.safeParse(await lireJson(req));
  if (!r.success) return reponse({ erreur: 'Le formulaire contient des erreurs.', erreurs: erreursParChamp(r.error) }, 400);
  const id = creerMembre(r.data);
  journaliser(req, 'membre_cree', id);
  return reponse({ id }, 201);
}

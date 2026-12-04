import { NextRequest } from 'next/server';
import { ajouterResolution, classement, listerResolutions } from '@/lib/db';
import { erreursParChamp, resolutionSchema } from '@/lib/validation';
import { exigerAdmin, journaliser, lireJson, reponse } from '@/lib/api';

export async function GET(req: NextRequest) {
  const refus = exigerAdmin(req, 'ctf'); if (refus) return refus;
  return reponse({ resolutions: listerResolutions(), classement: classement(50) });
}
/** Enregistre qu'un participant a résolu un défi (un participant ne marque les points d'un défi qu'une seule fois). */
export async function POST(req: NextRequest) {
  const refus = exigerAdmin(req, 'ctf'); if (refus) return refus;
  const r = resolutionSchema.safeParse(await lireJson(req));
  if (!r.success) return reponse({ erreur: 'Le formulaire contient des erreurs.', erreurs: erreursParChamp(r.error) }, 400);
  const issue = ajouterResolution(r.data.defiId, r.data.participant);
  if (issue === 'defi_inconnu') return reponse({ erreur: 'Ce défi n’existe plus.' }, 404);
  if (issue === 'doublon') return reponse({ erreur: 'Ce participant a déjà marqué les points de ce défi.', erreurs: { participant: 'Déjà enregistré pour ce défi.' } }, 409);
  journaliser(req, 'resolution_ajoutee', r.data.defiId);
  return reponse({ ok: true }, 201);
}

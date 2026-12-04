import { NextRequest } from 'next/server';
import { modifierEvenement, supprimerEvenement } from '@/lib/db';
import { erreursParChamp, evenementSchema } from '@/lib/validation';
import { exigerAdmin, lireJson, erreur, reponse, type Contexte } from '@/lib/api';

export async function PUT(req: NextRequest, { params }: Contexte) {
  const refus = exigerAdmin(req, 'evenements'); if (refus) return refus;
  const r = evenementSchema.safeParse(await lireJson(req));
  if (!r.success) return reponse({ erreur: 'Le formulaire contient des erreurs.', erreurs: erreursParChamp(r.error) }, 400);
  const { id } = await params;
  return modifierEvenement(id, r.data) ? reponse({ ok: true }) : erreur('Événement introuvable.', 404);
}
export async function DELETE(req: NextRequest, { params }: Contexte) {
  const refus = exigerAdmin(req, 'evenements'); if (refus) return refus;
  const { id } = await params;
  return supprimerEvenement(id) ? reponse({ ok: true }) : erreur('Événement introuvable.', 404);
}

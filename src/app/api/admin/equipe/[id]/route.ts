import { NextRequest } from 'next/server';
import { modifierMembre, supprimerMembre } from '@/lib/db';
import { erreursParChamp, membreSchema } from '@/lib/validation';
import { exigerAdmin, lireJson, erreur, reponse, type Contexte } from '@/lib/api';

export async function PUT(req: NextRequest, { params }: Contexte) {
  const refus = exigerAdmin(req); if (refus) return refus;
  const r = membreSchema.safeParse(await lireJson(req));
  if (!r.success) return reponse({ erreur: 'Le formulaire contient des erreurs.', erreurs: erreursParChamp(r.error) }, 400);
  const { id } = await params;
  return modifierMembre(id, r.data) ? reponse({ ok: true }) : erreur('Membre introuvable.', 404);
}
export async function DELETE(req: NextRequest, { params }: Contexte) {
  const refus = exigerAdmin(req); if (refus) return refus;
  const { id } = await params;
  return supprimerMembre(id) ? reponse({ ok: true }) : erreur('Membre introuvable.', 404);
}

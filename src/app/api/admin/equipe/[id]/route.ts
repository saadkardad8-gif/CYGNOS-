import { NextRequest } from 'next/server';
import { modifierMembre, supprimerMembre } from '@/lib/db';
import { erreursParChamp, membreSchema } from '@/lib/validation';
import { exigerAdmin, journaliser, lireJson, erreur, reponse, type Contexte } from '@/lib/api';

export async function PUT(req: NextRequest, { params }: Contexte) {
  const refus = exigerAdmin(req, 'equipe'); if (refus) return refus;
  const r = membreSchema.safeParse(await lireJson(req));
  if (!r.success) return reponse({ erreur: 'Le formulaire contient des erreurs.', erreurs: erreursParChamp(r.error) }, 400);
  const { id } = await params;
  if (!modifierMembre(id, r.data)) return erreur('Membre introuvable.', 404);
  journaliser(req, 'membre_modifie', id);
  return reponse({ ok: true });
}
export async function DELETE(req: NextRequest, { params }: Contexte) {
  const refus = exigerAdmin(req, 'equipe'); if (refus) return refus;
  const { id } = await params;
  if (!supprimerMembre(id)) return erreur('Membre introuvable.', 404);
  journaliser(req, 'membre_supprime', id);
  return reponse({ ok: true });
}

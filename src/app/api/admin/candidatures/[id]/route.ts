import { NextRequest } from 'next/server';
import { changerStatut, supprimerCandidature } from '@/lib/db';
import { statutSchema } from '@/lib/validation';
import { exigerAdmin, journaliser, lireJson, erreur, reponse, type Contexte } from '@/lib/api';

export async function PATCH(req: NextRequest, { params }: Contexte) {
  const refus = exigerAdmin(req, 'candidatures'); if (refus) return refus;
  const r = statutSchema.safeParse(await lireJson(req));
  if (!r.success) return erreur('Statut inconnu.');
  const { id } = await params;
  if (!changerStatut(id, r.data.statut)) return erreur('Candidature introuvable.', 404);
  journaliser(req, `candidature_${r.data.statut}`, id);
  return reponse({ ok: true });
}
export async function DELETE(req: NextRequest, { params }: Contexte) {
  const refus = exigerAdmin(req, 'candidatures'); if (refus) return refus;
  const { id } = await params;
  if (!supprimerCandidature(id)) return erreur('Candidature introuvable.', 404);
  journaliser(req, 'candidature_supprimee', id);
  return reponse({ ok: true });
}

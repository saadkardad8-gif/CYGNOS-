import { NextRequest } from 'next/server';
import { supprimerResolution } from '@/lib/db';
import { erreur, exigerAdmin, journaliser, reponse, type Contexte } from '@/lib/api';

export async function DELETE(req: NextRequest, { params }: Contexte) {
  const refus = exigerAdmin(req, 'ctf'); if (refus) return refus;
  const { id } = await params;
  if (!supprimerResolution(id)) return erreur('Résolution introuvable.', 404);
  journaliser(req, 'resolution_supprimee', id);
  return reponse({ ok: true });
}

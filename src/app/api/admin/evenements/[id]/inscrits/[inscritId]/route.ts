import { NextRequest } from 'next/server';
import { supprimerInscrit } from '@/lib/db';
import { erreur, exigerAdmin, journaliser, reponse } from '@/lib/api';

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string; inscritId: string }> }) {
  const refus = exigerAdmin(req, 'evenements'); if (refus) return refus;
  const { id, inscritId } = await params;
  if (!supprimerInscrit(id, inscritId)) return erreur('Inscription introuvable.', 404);
  journaliser(req, 'inscrit_supprime', inscritId);
  return reponse({ ok: true });
}

import { NextRequest } from 'next/server';
import { supprimerAbonne } from '@/lib/db';
import { erreur, exigerAdmin, journaliser, reponse, type Contexte } from '@/lib/api';

export async function DELETE(req: NextRequest, { params }: Contexte) {
  const refus = exigerAdmin(req, 'newsletter'); if (refus) return refus;
  const { id } = await params;
  if (!supprimerAbonne(id)) return erreur('Abonné introuvable.', 404);
  journaliser(req, 'newsletter_supprime', id);
  return reponse({ ok: true });
}

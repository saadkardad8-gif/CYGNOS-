import { NextRequest } from 'next/server';
import { supprimerReponseFaq } from '@/lib/db';
import { erreur, exigerAdmin, journaliser, reponse, type Contexte } from '@/lib/api';

export async function DELETE(req: NextRequest, { params }: Contexte) {
  const refus = exigerAdmin(req, 'messages'); if (refus) return refus;
  const { id } = await params;
  if (!supprimerReponseFaq(id)) return erreur('Réponse introuvable.', 404);
  journaliser(req, 'faq_reponse_supprimee', id);
  return reponse({ ok: true });
}

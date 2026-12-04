import { NextRequest } from 'next/server';
import { compterComptesAdmin, supprimerCompteAdmin } from '@/lib/db';
import { exigerAdmin, erreur, journaliser, type Contexte, reponse } from '@/lib/api';

export async function DELETE(req: NextRequest, { params }: Contexte) {
  const refus = exigerAdmin(req); if (refus) return refus;
  if (compterComptesAdmin() <= 1) return erreur('Conservez au moins un compte individuel pour accéder à l’administration.', 409);
  const { id } = await params;
  if (!supprimerCompteAdmin(id)) return erreur('Compte introuvable.', 404);
  journaliser(req, 'compte_supprime', id);
  return reponse({ ok: true });
}

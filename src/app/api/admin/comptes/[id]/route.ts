import { NextRequest } from 'next/server';
import { compterComptesAdmin, supprimerCompteAdmin } from '@/lib/db';
import { exigerAdmin, erreur, type Contexte, reponse } from '@/lib/api';

export async function DELETE(req: NextRequest, { params }: Contexte) {
  const refus = exigerAdmin(req); if (refus) return refus;
  if (compterComptesAdmin() <= 1) return erreur('Conservez au moins un compte individuel pour accéder à l’administration.', 409);
  const { id } = await params;
  return supprimerCompteAdmin(id) ? reponse({ ok: true }) : erreur('Compte introuvable.', 404);
}

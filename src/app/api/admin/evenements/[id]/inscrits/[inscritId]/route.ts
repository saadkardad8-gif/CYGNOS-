import { NextRequest } from 'next/server';
import { supprimerInscrit } from '@/lib/db';
import { confirmerInscriptionEvenement } from '@/lib/courriel';
import { erreur, exigerAdmin, journaliser, reponse } from '@/lib/api';

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string; inscritId: string }> }) {
  const refus = exigerAdmin(req, 'evenements'); if (refus) return refus;
  const { id, inscritId } = await params;
  const { ok, promus } = supprimerInscrit(id, inscritId);
  if (!ok) return erreur('Inscription introuvable.', 404);
  journaliser(req, 'inscrit_supprime', inscritId);
  for (const p of promus) void confirmerInscriptionEvenement(p.nom, p.email, p.titre, p.date, p.lieu);   // liste d'attente : la place libérée est attribuée
  return reponse({ ok: true, promus: promus.length });
}

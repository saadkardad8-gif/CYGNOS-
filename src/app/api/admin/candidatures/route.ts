import { NextRequest } from 'next/server';
import { listerCandidatures, purgerCandidaturesRefusees, supprimerToutesCandidatures } from '@/lib/db';
import { exigerAdmin, journaliser, lireJson, erreur, reponse } from '@/lib/api';

export async function GET(req: NextRequest) {
  const refus = exigerAdmin(req, 'candidatures'); if (refus) return refus;
  try { const n = purgerCandidaturesRefusees(); if (n > 0) journaliser(req, 'candidatures_refusees_purgees', String(n), 'systeme'); } catch (e) { console.error('[purge des candidatures refusées]', e); }
  return reponse({ candidatures: listerCandidatures() });
}
/** Suppression de toutes les candidatures : exige une confirmation explicite dans le corps de la requête. */
export async function DELETE(req: NextRequest) {
  const refus = exigerAdmin(req, 'candidatures'); if (refus) return refus;
  const corps = (await lireJson(req)) as { confirmer?: unknown } | null;
  if (corps?.confirmer !== true) return erreur('Confirmation manquante.');
  const supprimees = supprimerToutesCandidatures();
  journaliser(req, 'candidatures_purgees', String(supprimees));
  return reponse({ supprimees });
}

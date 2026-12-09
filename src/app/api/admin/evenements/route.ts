import { NextRequest } from 'next/server';
import { creerEvenement, listerEvenements } from '@/lib/db';
import { erreursParChamp, evenementSchema } from '@/lib/validation';
import { exigerAdmin, journaliser, lireJson, reponse } from '@/lib/api';
import { notifierNouvelEvenement } from '@/lib/push';

export async function GET(req: NextRequest) {
  const refus = exigerAdmin(req, 'evenements'); if (refus) return refus;
  return reponse({ evenements: listerEvenements() });
}
export async function POST(req: NextRequest) {
  const refus = exigerAdmin(req, 'evenements'); if (refus) return refus;
  const corps = await lireJson(req);
  const r = evenementSchema.safeParse(corps);
  if (!r.success) return reponse({ erreur: 'Le formulaire contient des erreurs.', erreurs: erreursParChamp(r.error) }, 400);
  const id = creerEvenement(r.data);
  // Les abonnés aux notifications sont prévenus, sauf si l'administrateur a décoché la case.
  let notifies: number | null = null;
  if ((corps as { notifier?: unknown } | null)?.notifier !== false) {
    try {
      const bilan = await Promise.race([notifierNouvelEvenement(r.data), new Promise<null>(ok => setTimeout(() => ok(null), 8000))]);
      if (bilan) { notifies = bilan.envoyes; journaliser(req, 'notification_push', `${bilan.envoyes} envoyée(s), ${bilan.retires} retirée(s), ${bilan.echecs} échec(s)`); }
    } catch { /* l'événement est créé : une panne de notification ne doit pas l'annuler */ }
  }
  return reponse({ id, notifies }, 201);
}

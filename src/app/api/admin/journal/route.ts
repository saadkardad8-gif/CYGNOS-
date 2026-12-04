import { NextRequest } from 'next/server';
import { derniersEvenementsAudit, verifierJournal } from '@/lib/db';
import { exigerAdmin, reponse } from '@/lib/api';

/** Derniers événements de sécurité et résultat de la vérification de la chaîne de signatures. */
export async function GET(req: NextRequest) {
  const refus = exigerAdmin(req, 'parametres'); if (refus) return refus;
  return reponse({ evenements: derniersEvenementsAudit(25), integrite: verifierJournal() });
}

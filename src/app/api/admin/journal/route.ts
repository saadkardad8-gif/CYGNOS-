import { NextRequest } from 'next/server';
import { derniersEvenementsAudit, reinitialiserJournal, toutLeJournal, verifierJournal } from '@/lib/db';
import { exigerAdmin, journaliser, lireJson, erreur, reponse } from '@/lib/api';

/** Derniers événements de sécurité et résultat de la vérification de la chaîne de signatures. ?export=1 renvoie tout le journal. */
export async function GET(req: NextRequest) {
  const refus = exigerAdmin(req, 'parametres'); if (refus) return refus;
  if (req.nextUrl.searchParams.get('export') === '1') return reponse({ evenements: toutLeJournal(), integrite: verifierJournal() });
  return reponse({ evenements: derniersEvenementsAudit(25), integrite: verifierJournal() });
}

/** Repart d'un journal vide. Exige une confirmation explicite ; la réinitialisation devient la première ligne du nouveau journal. */
export async function POST(req: NextRequest) {
  const refus = exigerAdmin(req, 'parametres'); if (refus) return refus;
  const corps = (await lireJson(req)) as { confirmer?: unknown } | null;
  if (corps?.confirmer !== true) return erreur('Confirmation manquante.');
  const efface = reinitialiserJournal();
  journaliser(req, 'journal_reinitialise', String(efface));
  return reponse({ efface });
}

import { NextRequest, NextResponse } from 'next/server';
import { listerActualites, listerCandidatures, listerDefis, listerEquipe, listerEvenements, listerInscrits, listerQuestionsFaqAdmin, listerOptionsSondage, compterBulletins, listerSuggestionsSondage, listerAbonnes, listerMessages, listerResolutions, listerRessources, listerCertificats } from '@/lib/db';
import { exigerAdmin, journaliser } from '@/lib/api';

export async function GET(req: NextRequest) {
  const refus = exigerAdmin(req, 'parametres'); if (refus) return refus;
  journaliser(req, 'sauvegarde_json');
  const json = JSON.stringify({ exporteLe: new Date().toISOString(), candidatures: listerCandidatures(), evenements: listerEvenements(), inscriptionsEvenements: listerEvenements().flatMap(e => listerInscrits(e.id).map(i => ({ evenement: e.titre, ...i }))), faq: listerQuestionsFaqAdmin(), sondage: { options: listerOptionsSondage(), bulletins: compterBulletins(), suggestions: listerSuggestionsSondage() }, equipe: listerEquipe(), actualites: listerActualites(), messages: listerMessages(), newsletter: listerAbonnes(), defisCtf: listerDefis(), resolutionsCtf: listerResolutions(), ressources: listerRessources(), certificats: listerCertificats() }, null, 2);
  return new NextResponse(json, { headers: {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Disposition': `attachment; filename="sauvegarde-cygnos-${new Date().toISOString().slice(0, 10)}.json"`,
    'Cache-Control': 'no-store'
  } });
}

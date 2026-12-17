import { NextRequest, NextResponse } from 'next/server';
import { listerActualites, listerCandidatures, listerDefis, listerEquipe, listerEvenements, listerInscrits, listerQuestionsFaqAdmin, listerOptionsSondage, compterBulletins, listerSuggestionsSondage, listerAbonnes, listerMessages, listerResolutions, listerRessources, lireMeta, ecrireMeta } from '@/lib/db';
import { exigerAdmin, journaliser, reponse } from '@/lib/api';

export async function GET(req: NextRequest) {
  const refus = exigerAdmin(req, 'parametres'); if (refus) return refus;
  /* ?statut=1 : date de la dernière sauvegarde téléchargée (pour le rappel de l'administration), sans rien télécharger. */
  if (req.nextUrl.searchParams.get('statut') === '1') return reponse({ derniere: lireMeta('derniere_sauvegarde') ?? null });
  journaliser(req, 'sauvegarde_json');
  ecrireMeta('derniere_sauvegarde', new Date().toISOString());
  const json = JSON.stringify({ exporteLe: new Date().toISOString(), candidatures: listerCandidatures(), evenements: listerEvenements(), inscriptionsEvenements: listerEvenements().flatMap(e => listerInscrits(e.id).map(i => ({ evenement: e.titre, ...i }))), faq: listerQuestionsFaqAdmin(), sondage: { options: listerOptionsSondage(), bulletins: compterBulletins(), suggestions: listerSuggestionsSondage() }, equipe: listerEquipe(), actualites: listerActualites(), messages: listerMessages(), newsletter: listerAbonnes(), defisCtf: listerDefis(), resolutionsCtf: listerResolutions(), ressources: listerRessources() }, null, 2);
  return new NextResponse(json, { headers: {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Disposition': `attachment; filename="sauvegarde-cygnos-${new Date().toISOString().slice(0, 10)}.json"`,
    'Cache-Control': 'no-store'
  } });
}

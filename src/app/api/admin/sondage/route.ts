import { NextRequest } from 'next/server';
import { compterBulletins, creerOptionSondage, ecarterSuggestion, listerOptionsSondage, listerSuggestionsSondage, remettreSondageAZero } from '@/lib/db';
import { actionSondageSchema, erreursParChamp } from '@/lib/validation';
import { exigerAdmin, journaliser, lireJson, reponse } from '@/lib/api';

export async function GET(req: NextRequest) {
  const refus = exigerAdmin(req, 'evenements'); if (refus) return refus;
  return reponse({ options: listerOptionsSondage(), bulletins: compterBulletins(), suggestions: listerSuggestionsSondage() });
}
export async function POST(req: NextRequest) {
  const refus = exigerAdmin(req, 'evenements'); if (refus) return refus;
  const r = actionSondageSchema.safeParse(await lireJson(req));
  if (!r.success) return reponse({ erreur: 'La demande contient des erreurs.', erreurs: erreursParChamp(r.error) }, 400);
  const a = r.data;
  if (a.action === 'ajouter') { const id = creerOptionSondage(a.libelle); journaliser(req, 'sondage_modifie', id); return reponse({ id }, 201); }
  if (a.action === 'adopter') { const id = creerOptionSondage(a.texte); ecarterSuggestion(a.texte); journaliser(req, 'sondage_modifie', id); return reponse({ id }, 201); }
  if (a.action === 'ecarter') { ecarterSuggestion(a.texte); return reponse({ ok: true }); }
  const n = remettreSondageAZero(); journaliser(req, 'sondage_raz', String(n));
  return reponse({ ok: true });
}

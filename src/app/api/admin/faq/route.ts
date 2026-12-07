import { NextRequest } from 'next/server';
import { ecrireQuestionFaq, lireQuestionFaq, listerReponsesFaq, purgerReponsesFaq } from '@/lib/db';
import { erreursParChamp, questionFaqSchema } from '@/lib/validation';
import { exigerAdmin, journaliser, lireJson, reponse } from '@/lib/api';

export async function GET(req: NextRequest) {
  const refus = exigerAdmin(req, 'messages'); if (refus) return refus;
  try { purgerReponsesFaq(); } catch (e) { console.error('[purge des réponses FAQ]', e); }
  return reponse({ question: lireQuestionFaq(), reponses: listerReponsesFaq() });
}
export async function PUT(req: NextRequest) {
  const refus = exigerAdmin(req, 'messages'); if (refus) return refus;
  const r = questionFaqSchema.safeParse(await lireJson(req));
  if (!r.success) return reponse({ erreur: 'Le formulaire contient des erreurs.', erreurs: erreursParChamp(r.error) }, 400);
  ecrireQuestionFaq(r.data.question);
  journaliser(req, 'faq_question_modifiee');
  return reponse({ ok: true });
}

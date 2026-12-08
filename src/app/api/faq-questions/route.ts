import { NextRequest } from 'next/server';
import { listerQuestionsFaq } from '@/lib/db';
import { reponse } from '@/lib/api';
import { avecCors } from '@/lib/vitrine';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// Lecture seule : les questions du formulaire de candidature, déjà visibles sur la page d'accueil.
export function GET(req: NextRequest) {
  return avecCors(req, reponse({ questions: listerQuestionsFaq() }));
}

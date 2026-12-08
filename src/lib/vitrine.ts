import { NextRequest, NextResponse } from 'next/server';

// Le site vitrine hébergé sur GitHub Pages n'a pas de serveur : il envoie les candidatures ici.
// Seules les routes qui appellent ces fonctions l'acceptent, sans cookie. L'administration reste réservée à ce domaine.
const ORIGINES = (process.env.ORIGINES_VITRINE || 'https://saadkardad8-gif.github.io').split(',').map(o => o.trim()).filter(Boolean);

export const origineVitrine = (req: NextRequest): boolean => ORIGINES.includes(req.headers.get('origin') ?? '');

/** Autorise le navigateur du site vitrine à lire la réponse. */
export function avecCors(req: NextRequest, res: NextResponse): NextResponse {
  res.headers.set('Vary', 'Origin');
  if (origineVitrine(req)) res.headers.set('Access-Control-Allow-Origin', req.headers.get('origin')!);
  return res;
}

/** Réponse à la vérification préalable (OPTIONS) que le navigateur envoie avant un POST en JSON. */
export function prevol(req: NextRequest): NextResponse {
  const res = new NextResponse(null, { status: 204 });
  if (origineVitrine(req)) {
    res.headers.set('Access-Control-Allow-Methods', 'POST');
    res.headers.set('Access-Control-Allow-Headers', 'Content-Type');
    res.headers.set('Access-Control-Max-Age', '600');
  }
  return avecCors(req, res);
}

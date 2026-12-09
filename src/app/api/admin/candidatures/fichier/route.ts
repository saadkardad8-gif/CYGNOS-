import { NextRequest, NextResponse } from 'next/server';
import { exigerAdmin, journaliser } from '@/lib/api';
import { lireFichier } from '@/lib/candidatures-fichier';

export const runtime = 'nodejs';

// Téléchargement du fichier texte des candidatures. Réservé aux comptes autorisés (connexion + double authentification + droit « candidatures »),
// chaque téléchargement est inscrit au journal de sécurité. Le chemin du fichier est fixe : rien de ce que le visiteur envoie n'intervient.
export async function GET(req: NextRequest) {
  const refus = exigerAdmin(req, 'candidatures'); if (refus) return refus;
  journaliser(req, 'export_txt');
  const contenu = lireFichier();
  if (contenu === null) return new NextResponse('Aucune candidature n’a encore été reçue : le fichier n’existe pas.', { status: 404, headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' } });
  return new NextResponse('\uFEFF' + contenu, { headers: {
    'Content-Type': 'text/plain; charset=utf-8',
    'Content-Disposition': `attachment; filename="candidatures-cygnos-${new Date().toISOString().slice(0, 10)}.txt"`,
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff'
  } });
}

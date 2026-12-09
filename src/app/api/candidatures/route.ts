import { NextRequest } from 'next/server';
import { erreur } from '@/lib/api';
import { avecCors, prevol } from '@/lib/vitrine';

export const runtime = 'nodejs';

export const OPTIONS = (req: NextRequest) => prevol(req);
export const POST = async (req: NextRequest) => avecCors(req, await recevoir(req));

// Le formulaire n'est relié à aucune base de données : la candidature est écrite dans un fichier texte (voir candidatures-fichier.ts).
// Formulaire statique : plus aucune candidature n'est reçue ni enregistrée par le serveur. Le visiteur télécharge son fichier TXT depuis le navigateur.
async function recevoir(_req: NextRequest) {
  return erreur('Ce formulaire est statique : la candidature se télécharge en fichier TXT depuis la page, rien n’est enregistré sur le site.', 410);
}

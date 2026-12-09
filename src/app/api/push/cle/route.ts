import { erreur, reponse } from '@/lib/api';
import { clePubliquePush, pushDisponible } from '@/lib/push';

export const runtime = 'nodejs';

/** Clé publique que le navigateur utilise pour s'abonner aux notifications (elle n'est pas secrète). */
export async function GET() {
  if (!pushDisponible()) return erreur('Les notifications ne sont pas disponibles pour le moment.', 503);
  return reponse({ cle: clePubliquePush() });
}

import type { Metadata } from 'next';
import { adminConfigure, comptesIndividuelsActifs, sessionAdmin } from '@/lib/auth';
import { listerEquipe } from '@/lib/db';
import { construireMoi } from '@/lib/moi';
import { roleAccesPourMembre } from '@/lib/acces';
import ConnexionAdmin from '@/components/admin/ConnexionAdmin';
import AdminApp from '@/components/admin/AdminApp';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Espace administration – CYGNOS', robots: { index: false, follow: false } };

export default async function PageAdmin() {
  const session = await sessionAdmin();
  if (!session) {
    // Page de connexion publique : on n'envoie la liste de l'équipe que pour la toute première configuration (aucun compte créé).
    // Dès que les comptes existent, aucun nom ni identifiant de membre n'est inclus dans la page.
    const individuel = comptesIndividuelsActifs();
    const equipe = individuel ? [] : listerEquipe().filter(m => roleAccesPourMembre(m.nom, m.role));
    return <ConnexionAdmin configure={adminConfigure()} individuel={individuel} equipe={equipe} />;
  }
  return <AdminApp moiInitial={construireMoi(session)} />;
}

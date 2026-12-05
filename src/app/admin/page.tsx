import type { Metadata } from 'next';
import { adminConfigure, comptesIndividuelsActifs, sessionAdmin } from '@/lib/auth';
import { listerEquipe, listerMembresSansCompte } from '@/lib/db';
import { construireMoi } from '@/lib/moi';
import { roleAccesPourFonction } from '@/lib/data';
import ConnexionAdmin from '@/components/admin/ConnexionAdmin';
import AdminApp from '@/components/admin/AdminApp';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Espace administration – CYGNOS', robots: { index: false, follow: false } };

export default async function PageAdmin() {
  const session = await sessionAdmin();
  if (!session) return <ConnexionAdmin configure={adminConfigure()} individuel={comptesIndividuelsActifs()} equipe={listerEquipe().filter(m => roleAccesPourFonction(m.role))} libres={listerMembresSansCompte().filter(m => roleAccesPourFonction(m.role))} />;
  return <AdminApp moiInitial={construireMoi(session)} />;
}

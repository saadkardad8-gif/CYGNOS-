import type { Metadata } from 'next';
import { adminConfigure, comptesIndividuelsActifs, sessionAdminValide } from '@/lib/auth';
import { listerEquipe } from '@/lib/db';
import ConnexionAdmin from '@/components/admin/ConnexionAdmin';
import AdminApp from '@/components/admin/AdminApp';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Espace administration – CYGNOS', robots: { index: false, follow: false } };

export default async function PageAdmin() {
  if (!(await sessionAdminValide())) return <ConnexionAdmin configure={adminConfigure()} individuel={comptesIndividuelsActifs()} equipe={listerEquipe()} />;
  return <AdminApp />;
}

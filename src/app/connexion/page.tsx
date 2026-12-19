import type { Metadata } from 'next';
import ConnexionIsga from '@/components/ConnexionIsga';
import { adresseSitePhp } from '@/lib/sync-php';

export const metadata: Metadata = { title: 'Connexion ISGA – CYGNOS', robots: { index: false, follow: false } };
export const dynamic = 'force-dynamic';

export default function PageConnexion() {
  return <ConnexionIsga urlPhp={adresseSitePhp()} />;
}

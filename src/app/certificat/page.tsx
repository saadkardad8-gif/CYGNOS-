import type { Metadata } from 'next';
import CertificatPublic from '@/components/CertificatPublic';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = {
  title: 'Vérifier un certificat – CYGNOS',
  description: 'Vérifiez l’authenticité d’un certificat de formation délivré par le club CYGNOS.',
  robots: { index: false, follow: false },
  alternates: { canonical: '/certificat' }
};

export default async function PageCertificat({ searchParams }: { searchParams: Promise<{ code?: string | string[] }> }) {
  const { code } = await searchParams;
  return <CertificatPublic code={Array.isArray(code) ? code[0] : code} />;
}

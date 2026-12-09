import type { Metadata } from 'next';
import CertificatPublic from '@/components/CertificatPublic';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = {
  title: 'Certificat CYGNOS',
  robots: { index: false, follow: false }
};

export default async function PageCertificatDirect({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  return <CertificatPublic code={decodeURIComponent(code)} />;
}

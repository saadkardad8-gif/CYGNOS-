import { SITE_URL } from '@/lib/data';

// security.txt (RFC 9116) : indique à un chercheur en sécurité comment signaler une faille.
export const dynamic = 'force-dynamic';

export function GET() {
  const expire = new Date(Date.now() + 365 * 24 * 3600 * 1000).toISOString();
  const corps = [
    `Contact: ${SITE_URL}/securite`,
    `Contact: ${SITE_URL}/#contact`,
    `Policy: ${SITE_URL}/securite`,
    `Expires: ${expire}`,
    'Preferred-Languages: fr, en',
    `Canonical: ${SITE_URL}/.well-known/security.txt`,
    '',
    '# Merci de signaler une faille de façon responsable : décrivez le problème sans accéder aux données des autres ni les modifier.',
    ''
  ].join('\n');
  return new Response(corps, { headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'public, max-age=86400' } });
}

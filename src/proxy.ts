// Porte d'entrée OPTIONNELLE de l'administration (désactivée par défaut, pour que le bureau se connecte depuis le lien « Administration » du site).
// Pour la fermer, définir ADMIN_PORTE=1 ET ADMIN_CLE_ACCES (24 caractères au moins) : sans la clé, /admin et /api/admin répondent « introuvable »,
// et seul le lien secret  https://votre-site/admin?acces=CLE  ouvre la porte pour un appareil (cookie fermé aux scripts, 30 jours).
// Sans ADMIN_PORTE=1, la clé est ignorée : la page de connexion reste publique mais protégée par mot de passe, double authentification et blocages.
import { createHmac, timingSafeEqual } from 'node:crypto';
import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

const COOKIE_PORTE = 'cygnos_porte';
const DUREE = 30 * 24 * 3600;

const cle = () => { if (process.env.ADMIN_PORTE !== '1') return null; const c = process.env.ADMIN_CLE_ACCES?.trim(); return c && c.length >= 24 ? c : null; };
/** Jeton du cookie : dérivé de la clé, il ne la contient jamais ; changer la clé ferme la porte à tous les appareils. */
const jeton = (c: string) => createHmac('sha256', (process.env.SESSION_SECRET || c) + '|porte').update(c).digest('base64url');
const egal = (a: string, b: string) => {
  const x = createHmac('sha256', 'comparaison').update(a).digest(), y = createHmac('sha256', 'comparaison').update(b).digest();
  return timingSafeEqual(x, y);
};

export function proxy(req: NextRequest) {
  const c = cle();
  if (!c) return NextResponse.next(); // porte désactivée (ou clé absente) : la page de connexion est accessible
  const { pathname, searchParams } = req.nextUrl;

  // Lien secret : on ouvre la porte pour cet appareil, puis on retire la clé de l'adresse.
  const fournie = searchParams.get('acces');
  if (req.method === 'GET' && pathname === '/admin' && fournie !== null && egal(fournie, c)) {
    const url = req.nextUrl.clone();
    url.searchParams.delete('acces');
    const res = NextResponse.redirect(url, 303);
    res.cookies.set(COOKIE_PORTE, jeton(c), { httpOnly: true, sameSite: 'strict', secure: process.env.NODE_ENV === 'production' && process.env.COOKIE_SECURE !== 'false', path: '/', maxAge: DUREE });
    res.headers.set('Cache-Control', 'no-store');
    return res;
  }

  const porte = req.cookies.get(COOKIE_PORTE)?.value;
  if (porte && egal(porte, jeton(c))) return NextResponse.next();

  // Porte fermée : même réponse qu'une page qui n'existe pas.
  if (pathname.startsWith('/api/')) return new NextResponse(null, { status: 404, headers: { 'Cache-Control': 'no-store' } });
  const res = NextResponse.rewrite(new URL('/page-introuvable', req.url));
  res.headers.set('Cache-Control', 'no-store');
  return res;
}

export const config = { matcher: ['/admin', '/admin/:path*', '/api/admin/:path*'] };

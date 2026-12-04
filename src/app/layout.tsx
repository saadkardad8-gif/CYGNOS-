import type { Metadata, Viewport } from 'next';
import localFont from 'next/font/local';
import '@/styles/main.scss';
import { ToastProvider } from '@/components/ToastProvider';
import CurseurCyber from '@/components/CurseurCyber';

const titre = localFont({ src: '../fonts/big-shoulders-display.woff2', variable: '--font-titre', weight: '100 900', display: 'swap' });
const corps = localFont({
  src: [
    { path: '../fonts/ibm-plex-sans-400.woff2', weight: '400' },
    { path: '../fonts/ibm-plex-sans-500.woff2', weight: '500' },
    { path: '../fonts/ibm-plex-sans-600.woff2', weight: '600' }
  ],
  variable: '--font-corps', display: 'swap'
});
const mono = localFont({ src: '../fonts/ibm-plex-mono-400.woff2', variable: '--font-mono', weight: '400 500', display: 'swap' });

export const metadata: Metadata = {
  title: 'CYGNOS – Club de cybersécurité de l’ISGA',
  description: 'CYGNOS, le club de cybersécurité de l’ISGA (Institut supérieur d’ingénierie et des affaires). Explorez la cybersécurité, maîtrisez la technologie, protégez l’avenir.'
};
export const viewport: Viewport = { themeColor: '#070c18', width: 'device-width', initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr" data-bs-theme="dark" className={`${titre.variable} ${corps.variable} ${mono.variable}`}>
      <body suppressHydrationWarning>
        <a className="passer-au-contenu" href="#contenu">Aller au contenu principal</a>
        <ToastProvider>
          {children}
          <CurseurCyber />
        </ToastProvider>
      </body>
    </html>
  );
}

import type { Metadata, Viewport } from 'next';
import localFont from 'next/font/local';
import '@/styles/main.scss';
import { ToastProvider } from '@/components/ToastProvider';
import CurseurCyber from '@/components/CurseurCyber';
import DefilementDoux from '@/components/DefilementDoux';
import DetailsSite from '@/components/DetailsSite';
import AssistantIA from '@/components/AssistantIA';
import TitreOnglet from '@/components/TitreOnglet';
import PluieDeCode from '@/components/PluieDeCode';
import EnregistrerHorsLigne from '@/components/EnregistrerHorsLigne';
import SansWifi from '@/components/SansWifi';
import { SITE_URL } from '@/lib/data';

const titre = localFont({ src: '../fonts/big-shoulders-display.woff2', variable: '--font-titre', weight: '100 900', display: 'swap' });
const corps = localFont({
  src: [
    { path: '../fonts/ibm-plex-sans-400.woff2', weight: '400' },
    { path: '../fonts/ibm-plex-sans-500.woff2', weight: '500' },
    { path: '../fonts/ibm-plex-sans-600.woff2', weight: '600' }
  ],
  variable: '--font-corps', display: 'swap'
});
const mono = localFont({ src: '../fonts/ibm-plex-mono-400.woff2', variable: '--font-mono', weight: '400 500', display: 'swap', preload: false });

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: 'CYGNOS – Club de cybersécurité de l’ISGA',
  description: 'CYGNOS, le club de cybersécurité de l’ISGA (Institut supérieur d’ingénierie et des affaires). Explorez la cybersécurité, maîtrisez la technologie, protégez l’avenir.',
  applicationName: 'CYGNOS',
  keywords: ['CYGNOS', 'club de cybersécurité', 'ISGA', 'cybersécurité', 'CTF', 'hacking éthique', 'Saad Kardad'],
  alternates: { canonical: '/' },
  icons: { apple: '/icons/apple-touch-icon.png' },
  appleWebApp: { capable: true, title: 'CYGNOS', statusBarStyle: 'black-translucent' },
  robots: { index: true, follow: true },
  openGraph: {
    type: 'website', locale: 'fr_FR', siteName: 'CYGNOS', url: '/',
    title: 'CYGNOS – Club de cybersécurité de l’ISGA',
    description: 'Le club de cybersécurité de l’ISGA : ateliers, défis CTF, ressources et équipe du bureau.',
    images: [{ url: '/images/cygnos-loup-og.png', width: 1200, height: 630, alt: 'Logo CYGNOS : un loup en facettes vertes aux yeux allumés' }]
  }
};
export const viewport: Viewport = { themeColor: '#070c18', width: 'device-width', initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr" data-bs-theme="dark" suppressHydrationWarning className={`${titre.variable} ${corps.variable} ${mono.variable}`}>
      <head>
        {/* Applique le thème clair choisi avant l'affichage, pour éviter un flash sombre. */}
        <script dangerouslySetInnerHTML={{ __html: "try{if(localStorage.getItem('cygnos-theme')==='light')document.documentElement.dataset.theme='light';var ef=localStorage.getItem('cygnos-effets');document.documentElement.dataset.effets=ef==='on'||ef==='off'?ef:(matchMedia('(prefers-reduced-motion: reduce)').matches?'off':'on')}catch(e){}if(location.pathname==='/'){var v=0;try{v=sessionStorage.getItem('cygnos-loup-vu')?1:0}catch(e){}document.documentElement.setAttribute('data-chargement',v?'2':'1')}" }} />
      </head>
      <body suppressHydrationWarning>
        <a className="passer-au-contenu" href="#contenu">Aller au contenu principal</a>
        <ToastProvider>
          {children}
          <DefilementDoux />
          <DetailsSite />
          <AssistantIA />
          <TitreOnglet />
          <PluieDeCode />
          <CurseurCyber />
          <EnregistrerHorsLigne />
          <SansWifi />
        </ToastProvider>
      </body>
    </html>
  );
}

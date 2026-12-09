import type { MetadataRoute } from 'next';

/** Manifeste de l'application installable (PWA) : le site s'ajoute à l'écran d'accueil et s'ouvre en plein écran. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: '/',
    name: 'CYGNOS – Club de cybersécurité de l’ISGA',
    short_name: 'CYGNOS',
    description: 'Ateliers, défis CTF, ressources et équipe du club de cybersécurité de l’ISGA.',
    lang: 'fr',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    orientation: 'portrait',
    background_color: '#070c18',
    theme_color: '#070c18',
    icons: [
      { src: '/icons/icone-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/icons/icone-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/icons/icone-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }
    ],
    shortcuts: [{ name: 'Événements', short_name: 'Événements', url: '/#evenements' }]
  };
}

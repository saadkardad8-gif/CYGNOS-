'use client';
import { SITE_URL } from '@/lib/data';
import { useToast } from './ToastProvider';

/** Bouton « Partager le site » : feuille de partage du téléphone, ou copie du lien sur ordinateur. */
export default function PartagerSite() {
  const notifier = useToast();
  const partager = async () => {
    const donnees = { title: 'CYGNOS – Club de cybersécurité de l’ISGA', text: 'Découvre le club de cybersécurité de l’ISGA.', url: SITE_URL };
    try {
      if (navigator.share) { await navigator.share(donnees); return; }
      await navigator.clipboard.writeText(SITE_URL); notifier('Lien du site copié.');
    } catch (e) {
      if ((e as Error).name === 'AbortError') return; // partage annulé par le visiteur
      notifier('Copie impossible : le lien est ' + SITE_URL, 'alerte');
    }
  };
  return <button type="button" className="pied-partage" onClick={partager}>Partager le site</button>;
}

'use client';
import { useState } from 'react';
import { INSTAGRAM_CLUB } from '@/lib/data';
import { useToast } from './ToastProvider';

const charger = (src: string) => new Promise<HTMLImageElement>((ok, ko) => { const i = new Image(); i.onload = () => ok(i); i.onerror = ko; i.src = src; });

/** Dessine l'image 1080 × 1920 d'une story : le loup, le nom du club, le lien du site et le compte Instagram. */
async function dessinerStory(): Promise<Blob> {
  const L = 1080, H = 1920;
  const c = document.createElement('canvas'); c.width = L; c.height = H;
  const x = c.getContext('2d')!;
  const [base, yeux] = await Promise.all([charger('/images/cygnos-loup-base.webp'), charger('/images/cygnos-loup-yeux-braise.webp')]);
  type Texte = CanvasRenderingContext2D & { letterSpacing?: string };
  const ctx = x as Texte;
  const police = 'system-ui, "Segoe UI", Roboto, Arial, sans-serif';

  const fond = x.createLinearGradient(0, 0, 0, H); fond.addColorStop(0, '#070c18'); fond.addColorStop(1, '#0d1a2b');
  x.fillStyle = fond; x.fillRect(0, 0, L, H);
  const halo = x.createRadialGradient(L / 2, 640, 20, L / 2, 640, 620); halo.addColorStop(0, 'rgba(148,225,65,0.20)'); halo.addColorStop(1, 'rgba(148,225,65,0)');
  x.fillStyle = halo; x.fillRect(0, 0, L, H);
  x.strokeStyle = 'rgba(148,225,65,0.05)'; x.lineWidth = 2;
  for (let p = 0; p <= L; p += 60) { x.beginPath(); x.moveTo(p, 0); x.lineTo(p, H); x.stroke(); }
  for (let p = 0; p <= H; p += 60) { x.beginPath(); x.moveTo(0, p); x.lineTo(L, p); x.stroke(); }

  // Tout le contenu reste entre 250 et 1670 px : les zones du haut et du bas sont recouvertes par l'interface d'Instagram.
  x.drawImage(base, 220, 300, 640, 623); x.drawImage(yeux, 220, 300, 640, 623);
  x.textAlign = 'center'; x.textBaseline = 'alphabetic';
  x.fillStyle = '#eaf1fb'; x.font = `800 150px ${police}`; ctx.letterSpacing = '26px'; x.fillText('CYGNOS', L / 2 + 13, 1110);
  x.fillStyle = '#8b9ab3'; x.font = `500 36px ${police}`; ctx.letterSpacing = '8px'; x.fillText('CLUB DE CYBERSÉCURITÉ · ISGA', L / 2 + 4, 1180);
  ctx.letterSpacing = '0px';
  x.fillStyle = '#94e14a'; x.fillRect(L / 2 - 80, 1230, 160, 4);
  x.fillStyle = '#94e14a'; x.font = `800 64px ${police}`; x.fillText('Rejoins la meute.', L / 2, 1340);
  x.fillStyle = '#c5d0e0'; x.font = `400 38px ${police}`; x.fillText('Ateliers, défis CTF et Cyber Lab.', L / 2, 1405);

  const hote = location.origin.replace(/^https?:\/\//, '').replace(/\/$/, '');
  x.font = `600 38px ui-monospace, Menlo, Consolas, monospace`;
  const l = Math.min(x.measureText(hote).width + 80, L - 80);
  x.strokeStyle = '#94e14a'; x.lineWidth = 3; x.beginPath(); x.roundRect(L / 2 - l / 2, 1480, l, 86, 43); x.stroke();
  x.fillStyle = '#eaf1fb'; x.fillText(hote, L / 2, 1535, L - 160);
  x.fillStyle = '#8b9ab3'; x.font = `500 34px ${police}`; x.fillText(`@${INSTAGRAM_CLUB}`, L / 2, 1620);

  return new Promise((ok, ko) => c.toBlob(b => (b ? ok(b) : ko(new Error('image'))), 'image/png'));
}

/** « Partager en story » : crée une image au format story. Sur téléphone, elle s'ouvre dans la feuille de partage (Instagram › Story) ;
 *  sinon elle est enregistrée pour être ajoutée à la story à la main. */
export default function PartagerStory() {
  const notifier = useToast();
  const [occupe, setOccupe] = useState(false);
  const lancer = async () => {
    if (occupe) return;
    setOccupe(true);
    try {
      const blob = await dessinerStory();
      const fichier = new File([blob], 'cygnos-story.png', { type: 'image/png' });
      if (navigator.canShare?.({ files: [fichier] })) {
        try { await navigator.share({ files: [fichier], text: `Rejoins CYGNOS, le club de cybersécurité de l’ISGA : ${location.origin}` }); return; }
        catch (e) { if ((e as Error).name === 'AbortError') return; }
      }
      const lien = document.createElement('a'); lien.href = URL.createObjectURL(blob); lien.download = 'cygnos-story.png';
      document.body.appendChild(lien); lien.click(); lien.remove(); setTimeout(() => URL.revokeObjectURL(lien.href), 4000);
      notifier('Image enregistrée : ajoute-la à ta story Instagram.');
    } catch { notifier('Impossible de créer l’image de story. Réessaie dans un instant.', 'alerte'); }
    finally { setOccupe(false); }
  };
  return <button type="button" className="pied-partage" onClick={lancer} disabled={occupe}>{occupe ? 'Création…' : 'Partager en story'}</button>;
}

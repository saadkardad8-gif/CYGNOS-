'use client';
import { useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import { useToast } from './ToastProvider';

const KONAMI = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'b', 'a'];

/** Petits détails du site : barre de lecture, bouton « retour en haut », message pour les curieux dans la console, code Konami. */
export default function DetailsSite() {
  const admin = usePathname().startsWith('/admin');
  const notifier = useToast();
  const barre = useRef<HTMLDivElement>(null);
  const [haut, setHaut] = useState(false);

  // Appareil réglé sur « moins d'animations » : les effets sont coupés par défaut ; on le dit une fois et on indique comment les activer.
  useEffect(() => {
    if (admin) return;
    try {
      if (document.documentElement.dataset.effets === 'off' && !localStorage.getItem('cygnos-effets') && !localStorage.getItem('cygnos-effets-info')) {
        localStorage.setItem('cygnos-effets-info', '1');
        notifier('Ton appareil demande moins d’animations : les effets sont coupés. Touche « Effets » en haut pour les activer.', 'alerte');
      }
    } catch { /* stockage indisponible */ }
  }, [admin, notifier]);

  // Barre de lecture + bouton « retour en haut » (une seule écoute du défilement, une mise à jour par image).
  useEffect(() => {
    if (admin) return;
    let attente = 0;
    const maj = () => {
      attente = 0;
      const total = document.documentElement.scrollHeight - window.innerHeight;
      const part = total > 0 ? Math.min(1, window.scrollY / total) : 0;
      if (barre.current) barre.current.style.transform = `scaleX(${part})`;
      setHaut(window.scrollY > 700);
    };
    const surDefilement = () => { if (!attente) attente = requestAnimationFrame(maj); };
    maj();
    window.addEventListener('scroll', surDefilement, { passive: true });
    window.addEventListener('resize', surDefilement);
    return () => { cancelAnimationFrame(attente); window.removeEventListener('scroll', surDefilement); window.removeEventListener('resize', surDefilement); };
  }, [admin]);

  // Message pour les curieux qui ouvrent la console (F12). Aucun secret : un petit défi et le lien pour rejoindre le club.
  useEffect(() => {
    if (admin) return;
    const deja = (window as unknown as { __cygnosConsole?: boolean });
    if (deja.__cygnosConsole) return;
    deja.__cygnosConsole = true;
    const defi = btoa('Bravo, curieux ! Dis le mot LOUP-VERT a un membre du bureau CYGNOS.');
    console.log('%c CYGNOS ', 'background:#94e14a;color:#06120a;font:800 22px sans-serif;padding:6px 10px;border-radius:4px');
    console.log('%cTu regardes sous le capot ? Voilà le genre de curiosité qu’on cherche.', 'font:600 13px sans-serif;color:#94e14a');
    console.log(`%cMini-défi : décode ce texte (indice : base64, atob() dans la console).\n${defi}`, 'font:12px monospace;color:#9fb0c8');
    console.log(`%cRejoins le club : ${location.origin}/#rejoindre`, 'font:12px sans-serif;color:#9fb0c8');
  }, [admin]);

  // Code Konami : bascule un mode « hacker » (teinte verte, police mono). Échap ou le même code pour en sortir.
  useEffect(() => {
    if (admin) return;
    let pos = 0;
    const basculer = () => {
      const r = document.documentElement;
      if (r.dataset.hacker) { delete r.dataset.hacker; notifier('Mode hacker désactivé.'); }
      else { r.dataset.hacker = '1'; notifier('Mode hacker activé. Échap pour en sortir.'); }
    };
    const touche = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && document.documentElement.dataset.hacker) { delete document.documentElement.dataset.hacker; return; }
      const cible = e.target as HTMLElement | null;
      if (cible && /^(INPUT|TEXTAREA|SELECT)$/.test(cible.tagName)) { pos = 0; return; }
      const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
      if (k === KONAMI[pos]) { pos++; if (pos === KONAMI.length) { pos = 0; basculer(); } } else pos = k === KONAMI[0] ? 1 : 0;
    };
    window.addEventListener('keydown', touche);
    return () => { window.removeEventListener('keydown', touche); delete document.documentElement.dataset.hacker; };
  }, [admin, notifier]);

  if (admin) return null;
  return (
    <>
      <div className="barre-lecture" aria-hidden="true"><div ref={barre} /></div>
      <button type="button" className={`retour-haut${haut ? ' visible' : ''}`} aria-label="Retour en haut de la page" tabIndex={haut ? 0 : -1}
        onClick={() => window.scrollTo({ top: 0 })}>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 19V5M5 12l7-7 7 7" /></svg>
      </button>
      <div className="calque-hacker" aria-hidden="true" />
    </>
  );
}

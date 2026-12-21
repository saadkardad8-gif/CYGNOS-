'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { MODE_PAGES } from '@/lib/pages';

type Entree = { groupe: string; titre: string; detail?: string; ancre?: string; chemin?: string };

const SECTIONS: [string, string][] = [
  ['accueil', 'Accueil'], ['apropos', 'À propos'], ['domaines', 'Nos domaines'], ['actualites', 'Actualités'], ['evenements', 'Événements'],
  ['arene', 'Cyber Arena (défis CTF)'], ['quiz', 'Quiz de cybersécurité'], ['ressources', 'Ressources pour apprendre'], ['cyberlab', 'Cyber Lab (horaires)'],
  ['equipe', 'Notre équipe'], ['rejoindre', 'Rejoindre CYGNOS (candidature, contact)']
];

const normaliser = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const dateFr = (iso: string) => { const d = new Date(iso + 'T00:00:00Z'); return isNaN(d.getTime()) ? '' : d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', timeZone: 'UTC' }); };

/** Recherche rapide : Ctrl + K (ou ⌘ K, ou « / » hors d'un champ) ouvre une fenêtre pour aller à une section, un événement, une actualité ou une ressource. */
export default function RechercheRapide({ accueil, evenements, actualites, ressources }: {
  accueil: boolean;
  evenements: { titre: string; date: string; type: string }[];
  actualites: { titre: string }[];
  ressources: { titre: string; categorie: string }[];
}) {
  const [ouvert, setOuvert] = useState(false);
  const [q, setQ] = useState('');
  const [actif, setActif] = useState(0);
  const champ = useRef<HTMLInputElement>(null);
  const liste = useRef<HTMLUListElement>(null);
  const retour = useRef<HTMLElement | null>(null);

  const entrees = useMemo<Entree[]>(() => [
    ...SECTIONS.map(([ancre, titre]) => ({ groupe: 'Sections', titre, ancre })),
    ...(MODE_PAGES ? [] : [{ groupe: 'Sections', titre: 'Statut du club (prochain événement, chiffres)', chemin: '/statut' }]),
    ...evenements.map(e => ({ groupe: 'Événements', titre: e.titre, detail: [e.date ? dateFr(e.date) : 'Date à confirmer', e.type].filter(Boolean).join(' · '), ancre: 'evenements' })),
    ...actualites.map(a => ({ groupe: 'Actualités', titre: a.titre, ancre: 'actualites' })),
    ...ressources.map(r => ({ groupe: 'Ressources', titre: r.titre, detail: r.categorie, ancre: 'ressources' }))
  ], [evenements, actualites, ressources]);

  const resultats = useMemo(() => {
    const mots = normaliser(q).split(/\s+/).filter(Boolean);
    if (!mots.length) return entrees.filter(e => e.groupe === 'Sections');
    return entrees.filter(e => { const t = normaliser(`${e.titre} ${e.detail ?? ''} ${e.groupe}`); return mots.every(m => t.includes(m)); }).slice(0, 30);
  }, [entrees, q]);

  const fermer = () => { setOuvert(false); retour.current?.focus(); };
  const ouvrir = () => { retour.current = document.activeElement as HTMLElement | null; setQ(''); setActif(0); setOuvert(true); };

  useEffect(() => {
    const touche = (e: KeyboardEvent) => {
      const cible = e.target as HTMLElement | null;
      const saisie = !!cible && (cible.tagName === 'INPUT' || cible.tagName === 'TEXTAREA' || cible.tagName === 'SELECT' || cible.isContentEditable);
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); ouvert ? fermer() : ouvrir(); return; }
      if (e.key === '/' && !saisie && !ouvert && !e.ctrlKey && !e.metaKey && !e.altKey) { e.preventDefault(); ouvrir(); }
    };
    const evenement = () => ouvrir();
    window.addEventListener('keydown', touche);
    window.addEventListener('cygnos-recherche', evenement);
    return () => { window.removeEventListener('keydown', touche); window.removeEventListener('cygnos-recherche', evenement); };
  });

  useEffect(() => { if (ouvert) champ.current?.focus(); }, [ouvert]);
  useEffect(() => { setActif(0); }, [q]);
  useEffect(() => { liste.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' }); }, [actif]);

  if (!ouvert) return null;
  const href = (e: Entree) => e.chemin ?? `${accueil ? '' : '/'}#${e.ancre}`;
  const clavier = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') { e.preventDefault(); fermer(); }
    else if (e.key === 'ArrowDown') { e.preventDefault(); setActif(a => Math.min(a + 1, resultats.length - 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActif(a => Math.max(a - 1, 0)); }
    else if (e.key === 'Enter') { e.preventDefault(); (liste.current?.querySelectorAll('a')[actif] as HTMLAnchorElement | undefined)?.click(); }
  };
  let groupeCourant = '';
  return (
    <div className="recherche-fond" onMouseDown={e => { if (e.target === e.currentTarget) fermer(); }}>
      <div className="recherche" role="dialog" aria-modal="true" aria-label="Recherche rapide" onKeyDown={clavier}>
        <div className="recherche-champ">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></svg>
          <input ref={champ} value={q} onChange={e => setQ(e.target.value)} placeholder="Aller à… (événement, actualité, ressource, section)" aria-label="Rechercher" role="combobox" aria-expanded="true" aria-controls="recherche-liste" aria-activedescendant={resultats.length ? `recherche-${actif}` : undefined} autoComplete="off" spellCheck={false} />
          <kbd>Échap</kbd>
        </div>
        <ul id="recherche-liste" ref={liste} role="listbox" className="recherche-liste">
          {resultats.length ? resultats.map((e, i) => {
            const entete = e.groupe !== groupeCourant ? (groupeCourant = e.groupe) : '';
            return (
              <li key={`${e.groupe}-${i}`} role="presentation">
                {entete && <p className="recherche-groupe">{entete}</p>}
                <a id={`recherche-${i}`} role="option" aria-selected={i === actif} className={i === actif ? 'actif' : ''} href={href(e)} onMouseMove={() => setActif(i)} onClick={() => setOuvert(false)}>
                  <span>{e.titre}</span>{e.detail && <small>{e.detail}</small>}
                </a>
              </li>
            );
          }) : <li className="recherche-vide" role="presentation">Aucun résultat pour « {q} ».</li>}
        </ul>
        <p className="recherche-aide">↑ ↓ pour choisir · Entrée pour ouvrir · Échap pour fermer</p>
      </div>
    </div>
  );
}

'use client';
import { usePathname } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import { MODE_PAGES } from '@/lib/pages';

type Tour = { role: 'user' | 'assistant'; content: string };
const CLE = 'cygnos-assistant';
const SUGGESTIONS = ['Comment rejoindre le club ?', 'Quels sont les prochains événements ?', 'Par où commencer en cybersécurité ?'];
const ACCUEIL = 'Salut ! Je suis l’assistant IA de CYGNOS. Pose-moi une question sur le club, les événements ou la cybersécurité.';

/** Bulle d'assistant IA. N'apparaît que si le serveur a une clé API configurée. L'historique reste dans l'onglet (sessionStorage) et n'est jamais enregistré côté serveur. */
function AssistantIAInterne() {
  const chemin = usePathname();
  const [actif, setActif] = useState(false);
  const [ouvert, setOuvert] = useState(false);
  const [tours, setTours] = useState<Tour[]>([]);
  const [saisie, setSaisie] = useState('');
  const [attente, setAttente] = useState(false);
  const [erreur, setErreur] = useState('');
  const fin = useRef<HTMLDivElement>(null);
  const champ = useRef<HTMLTextAreaElement>(null);
  const bouton = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    let vivant = true;
    fetch('/api/assistant').then(r => r.json()).then((d: { actif?: boolean }) => { if (vivant) setActif(d.actif === true); }).catch(() => {});
    try { const v = sessionStorage.getItem(CLE); if (v) setTours((JSON.parse(v) as Tour[]).slice(-12)); } catch { /* stockage indisponible */ }
    return () => { vivant = false; };
  }, []);
  useEffect(() => { try { sessionStorage.setItem(CLE, JSON.stringify(tours.slice(-12))); } catch { /* ignoré */ } }, [tours]);
  useEffect(() => { fin.current?.scrollIntoView({ block: 'end' }); }, [tours, attente, ouvert]);
  useEffect(() => { if (ouvert) champ.current?.focus(); }, [ouvert]);
  const fermer = useCallback(() => { setOuvert(false); bouton.current?.focus(); }, []);
  useEffect(() => {
    if (!ouvert) return;
    const f = (e: KeyboardEvent) => { if (e.key === 'Escape') fermer(); };
    document.addEventListener('keydown', f);
    return () => document.removeEventListener('keydown', f);
  }, [ouvert, fermer]);

  const envoyer = async (texte: string) => {
    const t = texte.trim().slice(0, 500);
    if (!t || attente) return;
    const suite: Tour[] = [...tours, { role: 'user', content: t }];
    setTours(suite); setSaisie(''); setErreur(''); setAttente(true);
    try {
      const r = await fetch('/api/assistant', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ messages: suite.slice(-11) }) });
      const d = await r.json() as { reponse?: string; erreur?: string };
      if (r.ok && d.reponse) setTours([...suite, { role: 'assistant', content: d.reponse }]);
      else setErreur(d.erreur ?? 'L’assistant est indisponible pour le moment.');
    } catch { setErreur('Connexion impossible. Vérifie ta connexion et réessaie.'); }
    setAttente(false);
  };

  if (!actif || chemin?.startsWith('/admin')) return null;
  return (
    <>
      <button ref={bouton} type="button" className={`assistant-bulle${ouvert ? ' ouvert' : ''}`} aria-expanded={ouvert} aria-controls="assistant-panneau" onClick={() => setOuvert(o => !o)}>
        <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12Z" /><path d="M9 11h.01M15 11h.01" /></svg>
        <span>Assistant</span>
      </button>
      {ouvert && (
        <section id="assistant-panneau" className="assistant-panneau" role="dialog" aria-label="Assistant IA CYGNOS">
          <header>
            <div><b>Assistant CYGNOS</b><small>IA · peut se tromper</small></div>
            <button type="button" className="assistant-fermer" onClick={fermer} aria-label="Fermer l’assistant">×</button>
          </header>
          <div className="assistant-fil" role="log" aria-live="polite" aria-relevant="additions">
            <p className="m bot">{ACCUEIL}</p>
            {!tours.length && <div className="assistant-suggestions">{SUGGESTIONS.map(s => <button key={s} type="button" onClick={() => void envoyer(s)}>{s}</button>)}</div>}
            {tours.map((t, i) => <p key={i} className={`m ${t.role === 'user' ? 'moi' : 'bot'}`}>{t.content}</p>)}
            {attente && <p className="m bot attente" aria-label="L’assistant écrit"><i /><i /><i /></p>}
            {erreur && <p className="m erreur" role="alert">{erreur}</p>}
            <div ref={fin} />
          </div>
          <form onSubmit={e => { e.preventDefault(); void envoyer(saisie); }}>
            <label htmlFor="assistant-champ" className="visually-hidden">Ton message</label>
            <textarea id="assistant-champ" ref={champ} rows={1} maxLength={500} placeholder="Écris ta question…" value={saisie} onChange={e => setSaisie(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); void envoyer(saisie); } }} />
            <button type="submit" disabled={attente || !saisie.trim()}>Envoyer</button>
          </form>
          <p className="assistant-note">Ne partage jamais de mot de passe ni de données personnelles.</p>
        </section>
      )}
    </>
  );
}


/** Désactivé dans la version GitHub Pages (pas de serveur). */
export default function AssistantIA() { return MODE_PAGES ? null : <AssistantIAInterne />; }

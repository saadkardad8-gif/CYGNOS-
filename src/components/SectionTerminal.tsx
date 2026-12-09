'use client';
import dynamic from 'next/dynamic';
import { useEffect, useRef, useState } from 'react';
import { Container } from 'react-bootstrap';
import type { DonneesTerminal } from './TerminalAccueil';

// Le terminal n'est téléchargé que lorsque la section approche de l'écran : il ne pèse rien au premier affichage.
const Terminal = dynamic(() => import('./TerminalAccueil'), { ssr: false, loading: () => <Attente /> });

function Attente() {
  return <div className="console term" aria-hidden="true"><div className="console-bar"><i /><i /><i /><span>cygnos@club — terminal interactif</span></div><div className="term-corps"><div className="c-mut">Chargement…</div></div></div>;
}

export default function SectionTerminal(props: DonneesTerminal) {
  const [pret, setPret] = useState(false);
  const zone = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = zone.current; if (!el) return;
    const obs = new IntersectionObserver(es => { if (es[0].isIntersecting) { setPret(true); obs.disconnect(); } }, { rootMargin: '400px 0px' });
    obs.observe(el);
    return () => obs.disconnect();
  }, []);
  return (
    <section className="sec terminal-sec" id="terminal" aria-labelledby="t-terminal">
      <Container>
        <div className="tete">
          <h2 className="h2" id="t-terminal">Essayez le terminal</h2>
          <p className="chapo">Posez vos questions comme dans un vrai shell : <code>help</code>, <code>team</code>, <code>events</code>, <code>join</code>…</p>
        </div>
        <div ref={zone} className="term-hote">{pret ? <Terminal {...props} /> : <Attente />}</div>
      </Container>
    </section>
  );
}

'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Col, Container, Row } from 'react-bootstrap';
import StatutLab from './StatutLab';

type Ligne = { cmd?: string; o?: string; c?: string };
const SCRIPT: Ligne[] = [
  { cmd: 'nmap -sV 10.10.10.12' },
  { o: 'Analyse de la cible 10.10.10.12 (réseau isolé)…', c: 'c-mut' },
  { o: 'PORT       ÉTAT     SERVICE  VERSION' },
  { o: '22/tcp     ouvert   ssh      OpenSSH 7.2' },
  { o: '80/tcp     ouvert   http     Apache 2.4.18' },
  { o: '3306/tcp   filtré   mysql' },
  { o: '' },
  { o: 'Constat : Apache 2.4.18 est une version ancienne.', c: 'c-ambre' },
  { o: 'Étape suivante : rechercher les vulnérabilités connues, puis documenter.', c: 'c-ok' }
];
const OUTILS = [
  ['Kali Linux', 'https://www.kali.org/'],
  ['Nmap', 'https://nmap.org/'],
  ['Wireshark', 'https://www.wireshark.org/'],
  ['Burp Suite', 'https://portswigger.net/burp'],
  ['Metasploit', 'https://www.metasploit.com/'],
  ['Ghidra', 'https://ghidra-sre.org/'],
  ['Autopsy', 'https://www.autopsy.com/'],
  ['John the Ripper', 'https://www.openwall.com/john/']
];
const pause = (ms: number) => new Promise(r => setTimeout(r, ms));

function Terminal() {
  const [lignes, setLignes] = useState<Ligne[]>([]);
  const jeton = useRef(0);
  const zone = useRef<HTMLDivElement>(null);
  const lance = useRef(false);

  const jouer = useCallback(async () => {
    const mon = ++jeton.current, reduit = matchMedia('(prefers-reduced-motion: reduce)').matches;
    do {
      setLignes([]);
      for (const l of SCRIPT) {
        if (mon !== jeton.current) return;
        if (l.cmd) {
          setLignes(p => [...p, { cmd: '' }]);
          for (let i = 1; i <= l.cmd.length; i++) {
            if (mon !== jeton.current) return;
            const texte = l.cmd.slice(0, i);
            setLignes(p => [...p.slice(0, -1), { cmd: texte }]);
            if (!reduit) await pause(45);
          }
          if (!reduit) await pause(350);
        } else {
          setLignes(p => [...p, l]);
          if (!reduit) await pause(260);
        }
      }
      if (!reduit) await pause(1800);
    } while (!reduit && mon === jeton.current);
  }, []);

  useEffect(() => {
    const el = zone.current; if (!el) return;
    const obs = new IntersectionObserver(es => { if (es[0].isIntersecting && !lance.current) { lance.current = true; jouer(); obs.disconnect(); } }, { threshold: 0.35 });
    obs.observe(el);
    return () => { obs.disconnect(); jeton.current++; };
  }, [jouer]);

  return (
    <>
      <div className="console" ref={zone}>
        <div className="console-bar"><i /><i /><i /><span>cyber-lab — réseau isolé</span></div>
        <div className="console-corps" aria-label="Simulation d’une analyse réseau dans le laboratoire">
          {lignes.map((l, i) => l.cmd !== undefined
            ? <div key={i}><span className="c-ok">cygnos@lab:~$ </span>{l.cmd}</div>
            : <div key={i} className={l.c}>{l.o}</div>)}
        </div>
      </div>
      <p className="note-sim">Simulation pédagogique.</p>
    </>
  );
}

export default function CyberLab() {
  return (
    <section className="sec" id="cyberlab" data-section="cyberlab" aria-labelledby="t-lab">
      <Container>
        <div className="tete">
          <h2 className="h2" id="t-lab">Laboratoire de cybersécurité</h2>
          <p className="chapo">Un espace de travail isolé où l’on expérimente, on casse, on répare et on documente.</p>
          <StatutLab />
        </div>
        <Row className="gx-lg-5 gy-5">
          <Col lg={7}><Terminal /></Col>
          <Col lg={5}>
            <ul className="lab-liste">
              <li><b>Environnement isolé</b><span>Les exercices se font sur un réseau fermé, sans impact sur l’extérieur.</span></li>
              <li><b>Machines virtuelles</b><span>Cibles vulnérables à attaquer, postes de défense à durcir.</span></li>
              <li><b>Scénarios guidés</b><span>Du premier scan réseau à la rédaction du rapport final.</span></li>
            </ul>
            <div className="outils"><h3>Outils que l’on y prend en main</h3><div>{OUTILS.map(([nom, url]) => <a className="tag" key={nom} href={url} target="_blank" rel="noopener noreferrer" aria-label={`${nom} — site officiel (nouvel onglet)`}>{nom}</a>)}</div></div>
          </Col>
        </Row>
      </Container>
    </section>
  );
}

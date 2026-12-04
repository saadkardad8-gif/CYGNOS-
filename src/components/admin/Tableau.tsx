'use client';
import { Col, Row } from 'react-bootstrap';
import { STATUTS, nomDomaine, nomNiveau } from '@/lib/data';
import type { Candidature } from '@/lib/db';

function compter(liste: Candidature[], cle: 'campus' | 'niveau' | 'domaines' | 'statut') {
  const m: Record<string, number> = {};
  liste.forEach(c => { const v = c[cle]; (Array.isArray(v) ? v : [v]).forEach(x => { if (x) m[x] = (m[x] || 0) + 1; }); });
  return m;
}
function Barres({ donnees, nom = (k: string) => k }: { donnees: Record<string, number>; nom?: (k: string) => string }) {
  const e = Object.entries(donnees).sort((a, b) => b[1] - a[1]);
  if (!e.length) return <p className="text-brume mb-0">Aucune donnée pour l’instant.</p>;
  const max = e[0][1];
  return <>{e.map(([k, n]) => (
    <div className="barre" key={k}><span title={nom(k)}>{nom(k)}</span><i style={{ '--w': `${Math.round((n / max) * 100)}%` } as React.CSSProperties} /><em>{n}</em></div>
  ))}</>;
}

export default function Tableau({ candidatures: c }: { candidatures: Candidature[] }) {
  const n = (s: string) => c.filter(x => x.statut === s).length;
  return (
    <>
      <h2>Tableau de bord</h2>
      <p className="sous">Vue d’ensemble des candidatures reçues.</p>
      <Row className="g-3 mb-3">
        <Col xs={6} lg={3}><div className="kpi"><b>{c.length}</b><span>Candidatures au total</span></div></Col>
        <Col xs={6} lg={3}><div className="kpi nv"><b>{n('nouvelle')}</b><span>Nouvelles à traiter</span></div></Col>
        <Col xs={6} lg={3}><div className="kpi ac"><b>{n('acceptee')}</b><span>Acceptées</span></div></Col>
        <Col xs={6} lg={3}><div className="kpi rf"><b>{n('refusee')}</b><span>Refusées</span></div></Col>
      </Row>
      <Row className="g-3">
        <Col lg={6}><div className="bloc"><h3>Par campus</h3><Barres donnees={compter(c, 'campus')} /></div></Col>
        <Col lg={6}><div className="bloc"><h3>Par niveau</h3><Barres donnees={compter(c, 'niveau')} nom={nomNiveau} /></div></Col>
        <Col lg={6}><div className="bloc"><h3>Domaines les plus demandés</h3><Barres donnees={compter(c, 'domaines')} nom={nomDomaine} /></div></Col>
        <Col lg={6}><div className="bloc"><h3>Par statut</h3><Barres donnees={compter(c, 'statut')} nom={k => STATUTS[k as keyof typeof STATUTS] ?? k} /></div></Col>
      </Row>
    </>
  );
}

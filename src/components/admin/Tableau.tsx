'use client';
import { useState } from 'react';
import { Button, Col, Row } from 'react-bootstrap';
import { STATUTS, nomDomaine, nomNiveau } from '@/lib/data';
import type { Candidature, PointJour, StatistiquesJour } from '@/lib/db';
import { appel } from '@/lib/client';
import { useToast } from '../ToastProvider';
import ConfirmationModal from './ConfirmationModal';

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

const jourCourt = (iso: string) => { const d = new Date(iso + 'T00:00:00Z'); return d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', timeZone: 'UTC' }); };
const somme = (l: PointJour[]) => l.reduce((t, p) => t + p.nb, 0);

/** Histogramme par jour : une colonne par jour, la hauteur est proportionnelle au nombre. */
function Colonnes({ points, unite }: { points: PointJour[]; unite: string }) {
  const max = Math.max(1, ...points.map(p => p.nb));
  const resume = `${somme(points)} ${unite} sur ${points.length} jours. ` + points.map(p => `${jourCourt(p.jour)} : ${p.nb}`).join(', ');
  return (
    <div className="colonnes" role="img" aria-label={resume}>
      {points.map(p => (
        <div className="col-jour" key={p.jour} title={`${jourCourt(p.jour)} : ${p.nb} ${unite}`}>
          <em>{p.nb || ''}</em>
          <i style={{ '--h': `${p.nb ? Math.max(4, Math.round((p.nb / max) * 100)) : 0}%` } as React.CSSProperties} />
          <span>{new Date(p.jour + 'T00:00:00Z').getUTCDate()}</span>
        </div>
      ))}
    </div>
  );
}

export default function Tableau({ candidatures: c, stats, peutRemettreAZero, recharger }: { candidatures: Candidature[]; stats: StatistiquesJour | null; peutRemettreAZero: boolean; recharger: () => Promise<void> }) {
  const notifier = useToast();
  const [confirmer, setConfirmer] = useState(false);
  const remettreAZero = async () => {
    setConfirmer(false);
    const r = await appel('/api/admin/statistiques', 'DELETE');
    if (r.ok) { notifier('Compteur de visites remis à zéro.'); await recharger(); } else notifier(r.data.erreur ?? 'Remise à zéro impossible.', 'erreur');
  };
  const n = (s: string) => c.filter(x => x.statut === s).length;
  const aujourdhui = stats?.visites.at(-1)?.nb ?? 0;
  return (
    <>
      <h2>Tableau de bord</h2>
      <p className="sous">Vue d’ensemble du site et des candidatures reçues.</p>
      {stats && <>
        <Row className="g-3 mb-3">
          <Col xs={6} lg={3}><div className="kpi"><b>{aujourdhui}</b><span>Visites aujourd’hui</span></div></Col>
          <Col xs={6} lg={3}><div className="kpi"><b>{somme(stats.visites)}</b><span>Visites sur 14 jours</span></div></Col>
          <Col xs={6} lg={3}><div className="kpi"><b>{stats.totalVisites}</b><span>Visites depuis le début</span></div></Col>
          <Col xs={6} lg={3}><div className="kpi ac"><b>{somme(stats.inscriptions)}</b><span>Inscriptions aux événements (14 jours)</span></div></Col>
        </Row>
        <Row className="g-3 mb-4">
          <Col lg={6}><div className="bloc"><h3>Visites par jour</h3><Colonnes points={stats.visites} unite="visites" /><small className="text-brume">Un visiteur compte une fois par jour (14 derniers jours, heure du Maroc).</small>{peutRemettreAZero && <div className="mt-2"><Button variant="ligne" size="sm" onClick={() => setConfirmer(true)}>Remettre le compteur à zéro</Button></div>}</div></Col>
          <Col lg={6}><div className="bloc"><h3>Inscriptions par jour</h3><Colonnes points={stats.inscriptions} unite="inscriptions" /><small className="text-brume">Inscriptions aux événements, liste d’attente comprise.</small></div></Col>
          <Col lg={12}><div className="bloc"><h3>Candidatures par jour</h3><Colonnes points={stats.candidatures} unite="candidatures" /></div></Col>
        </Row>
      </>}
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
      <ConfirmationModal ouvert={confirmer} titre="Remettre le compteur de visites à zéro ?" libelle="Remettre à zéro" message="Les visites comptées jusqu’ici sont effacées (totaux et graphique). Les candidatures et les inscriptions ne sont pas touchées. Cette action est inscrite au journal de sécurité."
        onConfirmer={remettreAZero} onAnnuler={() => setConfirmer(false)} />
    </>
  );
}

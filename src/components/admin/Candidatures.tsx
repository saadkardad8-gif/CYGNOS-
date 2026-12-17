'use client';
import { Fragment, useMemo, useState } from 'react';
import { Button, Col, Form, Modal, Row, Table } from 'react-bootstrap';
import { CAMPUS, STATUTS, nomDomaine, nomNiveau, type Statut } from '@/lib/data';
import type { Candidature } from '@/lib/db';
import { appel, dateHeureFr } from '@/lib/client';
import { lienGmail } from '@/lib/gmail';
import { useToast } from '../ToastProvider';
import ConfirmationModal from './ConfirmationModal';
import AccueilMembre from './AccueilMembre';

export default function Candidatures({ candidatures, recharger }: { candidatures: Candidature[]; recharger: () => Promise<void> }) {
  const notifier = useToast();
  const [q, setQ] = useState('');
  const [statut, setStatut] = useState('');
  const [campus, setCampus] = useState('');
  const [ouverte, setOuverte] = useState<string | null>(null);
  const [aSupprimer, setASupprimer] = useState<Candidature | null>(null);

  const liste = useMemo(() => {
    const t = q.trim().toLowerCase();
    return candidatures.filter(c => (!statut || c.statut === statut) && (!campus || c.campus === campus) &&
      (!t || [c.nom, c.email, c.telephone, c.filiere, c.motivation, ...c.reponses.map(r => r.texte)].some(v => v.toLowerCase().includes(t))));
  }, [candidatures, q, statut, campus]);
  const nb = (s: string) => candidatures.filter(c => c.statut === s).length;
  const sel = candidatures.find(c => c.id === ouverte) ?? null;

  const changerStatut = async (c: Candidature, s: string) => {
    const r = await appel(`/api/admin/candidatures/${c.id}`, 'PATCH', { statut: s });
    if (r.ok) { notifier(`Statut mis à jour : ${STATUTS[s as Statut]}.`); await recharger(); } else notifier(r.data.erreur ?? 'Mise à jour impossible.', 'erreur');
  };
  const supprimer = async () => {
    if (!aSupprimer) return;
    const r = await appel(`/api/admin/candidatures/${aSupprimer.id}`, 'DELETE');
    setASupprimer(null); setOuverte(null);
    if (r.ok) { notifier('Candidature supprimée.'); await recharger(); } else notifier(r.data.erreur ?? 'Suppression impossible.', 'erreur');
  };

  return (
    <>
      <h2>Candidatures</h2>
      <AccueilMembre />
      <div className="stat-puces" role="group" aria-label="Candidatures par statut">
        {([['', 'Toutes', candidatures.length], ['nouvelle', 'Nouvelles', nb('nouvelle')], ['en_cours', 'En cours', nb('en_cours')], ['acceptee', 'Acceptées', nb('acceptee')], ['refusee', 'Refusées', nb('refusee')]] as [string, string, number][]).map(([k, nom, n]) => (
          <button key={k} type="button" className={`stat-puce${k ? ` sp-${k}` : ''}${statut === k ? ' actif' : ''}`} aria-pressed={statut === k} onClick={() => setStatut(k)}>
            <b>{n}</b><span>{nom}</span>
          </button>
        ))}
      </div>
      <p className="sous">{liste.length} candidature{liste.length > 1 ? 's' : ''} affichée{liste.length > 1 ? 's' : ''} sur {candidatures.length}</p>
      <Row className="g-3 mb-3 align-items-end">
        <Col md={5}><Form.Label htmlFor="fq">Rechercher</Form.Label><Form.Control id="fq" type="search" placeholder="Nom, e-mail, filière, motivation ou réponses" value={q} onChange={e => setQ(e.target.value)} /></Col>
        <Col sm={6} md={3}><Form.Label htmlFor="fs">Statut</Form.Label>
          <Form.Select id="fs" value={statut} onChange={e => setStatut(e.target.value)}><option value="">Tous les statuts</option>{Object.entries(STATUTS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Form.Select></Col>
        <Col sm={6} md={2}><Form.Label htmlFor="fc">Campus</Form.Label>
          <Form.Select id="fc" value={campus} onChange={e => setCampus(e.target.value)}><option value="">Tous</option>{CAMPUS.map(c => <option key={c}>{c}</option>)}</Form.Select></Col>
        <Col md={2} className="d-grid gap-2">
          <a className="btn btn-primary btn-sm btn-facette w-100" href="/api/admin/candidatures/fichier" download>Télécharger le fichier TXT</a>
          <a className="btn btn-ligne btn-sm w-100" href="/api/admin/candidatures/export" download>Exporter en CSV</a>
        </Col>
      </Row>
      <div className="table-cy">
        <Table responsive hover className="mb-0 align-middle" style={{ minWidth: 760 }}>
          <thead><tr><th>Reçue le</th><th>Candidat</th><th>Campus</th><th>Études</th><th>Niveau</th><th>Statut</th><th><span className="sr-only-cy">Actions</span></th></tr></thead>
          <tbody>
            {liste.length ? liste.map(c => (
              <tr key={c.id}>
                <td>{dateHeureFr(c.creeLe)}</td>
                <td><b>{c.nom}</b><span className="sec-l">{c.email}</span></td>
                <td>{c.campus}</td>
                <td>{c.filiere}<span className="sec-l">{c.annee}</span></td>
                <td>{nomNiveau(c.niveau)}</td>
                <td><span className={`statut st-${c.statut}`}>{STATUTS[c.statut] ?? c.statut}</span></td>
                <td><Button variant="ligne" size="sm" onClick={() => setOuverte(c.id)}>Consulter</Button></td>
              </tr>
            )) : (
              <tr><td colSpan={7} className="text-brume p-4">{candidatures.length
                ? 'Aucune candidature ne correspond à ces filtres. Modifiez la recherche ou changez les filtres.'
                : 'Le formulaire est statique : rien n’est enregistré sur le site. Chaque candidat télécharge son propre fichier TXT et le transmet au bureau.'}</td></tr>
            )}
          </tbody>
        </Table>
      </div>

      <Modal show={!!sel && !aSupprimer} onHide={() => setOuverte(null)} centered size="lg" scrollable>
        {sel && (
          <>
            <Modal.Header closeButton closeLabel="Fermer"><Modal.Title>{sel.nom}</Modal.Title></Modal.Header>
            <Modal.Body>
              <dl className="fiche">
                <dt>Reçue le</dt><dd>{dateHeureFr(sel.creeLe)}</dd>
                <dt>E-mail</dt><dd><a href={`mailto:${sel.email}`}>{sel.email}</a> · <a href={lienGmail(sel.email, 'CYGNOS : votre candidature', `Bonjour ${sel.nom},\n\n`)} target="_blank" rel="noopener noreferrer">Répondre dans Gmail</a></dd>
                <dt>Téléphone</dt><dd><a href={`tel:${sel.telephone.replace(/[^\d+]/g, '')}`}>{sel.telephone}</a></dd>
                <dt>Campus</dt><dd>{sel.campus}</dd>
                <dt>Filière</dt><dd>{sel.filiere} ({sel.annee})</dd>
                <dt>Niveau</dt><dd>{nomNiveau(sel.niveau)}</dd>
                <dt>Domaines</dt><dd>{sel.domaines.map(nomDomaine).join(', ') || '—'}</dd>
                <dt>Motivation</dt><dd>{sel.motivation}</dd>
              </dl>
              {sel.reponses.length > 0 && (
                <>
                  <h3 className="h6 mt-4">Réponses aux questions du club</h3>
                  <dl className="fiche">
                    {sel.reponses.map((r, i) => <Fragment key={i}><dt>{r.question}</dt><dd style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{r.texte}</dd></Fragment>)}
                  </dl>
                </>
              )}
              <Form.Group className="mt-4" controlId="d-statut">
                <Form.Label>Statut de la candidature</Form.Label>
                <Form.Select value={sel.statut} onChange={e => changerStatut(sel, e.target.value)}>{Object.entries(STATUTS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Form.Select>
              </Form.Group>
            </Modal.Body>
            <Modal.Footer className="border-0">
              <Button variant="danger" size="sm" className="btn-facette me-auto" onClick={() => setASupprimer(sel)}>Supprimer</Button>
              <Button variant="ligne" size="sm" onClick={() => setOuverte(null)}>Fermer</Button>
            </Modal.Footer>
          </>
        )}
      </Modal>
      <ConfirmationModal ouvert={!!aSupprimer} titre="Supprimer cette candidature ?" libelle="Supprimer"
        message={aSupprimer ? `La candidature de ${aSupprimer.nom} sera supprimée définitivement. Cette action est irréversible.` : ''}
        onConfirmer={supprimer} onAnnuler={() => setASupprimer(null)} />
    </>
  );
}

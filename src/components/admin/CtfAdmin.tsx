'use client';
import { useCallback, useEffect, useState } from 'react';
import { Button, Col, Form, Row } from 'react-bootstrap';
import { DIFFICULTES, DOMAINES, nomDomaine } from '@/lib/data';
import type { Defi, LigneClassement, Resolution } from '@/lib/db';
import { appel, dateHeureFr } from '@/lib/client';
import { useToast } from '../ToastProvider';
import ConfirmationModal from './ConfirmationModal';

const VIDE = { titre: '', categorie: DOMAINES[3].id, difficulte: 'facile', points: 10, description: '', publie: true };

export default function CtfAdmin({ defis, recharger }: { defis: Defi[]; recharger: () => Promise<void> }) {
  const notifier = useToast();
  const [form, setForm] = useState<typeof VIDE>(VIDE);
  const [edition, setEdition] = useState<string | null>(null);
  const [err, setErr] = useState<Record<string, string>>({});
  const [aSupprimer, setASupprimer] = useState<Defi | null>(null);
  const [resolutions, setResolutions] = useState<Resolution[]>([]);
  const [classement, setClassement] = useState<LigneClassement[]>([]);
  const [saisie, setSaisie] = useState({ defiId: '', participant: '' });
  const [errR, setErrR] = useState<Record<string, string>>({});

  const chargerResolutions = useCallback(async () => {
    const r = await appel<{ resolutions: Resolution[]; classement: LigneClassement[] }>('/api/admin/ctf/resolutions');
    if (r.ok) { setResolutions(r.data.resolutions); setClassement(r.data.classement); }
  }, []);
  useEffect(() => { void chargerResolutions(); }, [chargerResolutions, defis]);

  const annuler = () => { setEdition(null); setForm(VIDE); setErr({}); };
  const modifier = (d: Defi) => { setEdition(d.id); setErr({}); setForm({ titre: d.titre, categorie: d.categorie, difficulte: d.difficulte, points: d.points, description: d.description, publie: d.publie }); document.getElementById('df-titre')?.focus(); };
  const enregistrer = async (e: React.FormEvent) => {
    e.preventDefault();
    const r = edition ? await appel(`/api/admin/ctf/defis/${edition}`, 'PUT', form) : await appel('/api/admin/ctf/defis', 'POST', form);
    if (!r.ok) { setErr(r.data.erreurs ?? {}); if (!r.data.erreurs) notifier(r.data.erreur ?? 'Enregistrement impossible.', 'erreur'); return; }
    notifier(edition ? 'Défi modifié.' : 'Défi ajouté.'); annuler(); await recharger();
  };
  const supprimer = async () => {
    if (!aSupprimer) return;
    const cible = aSupprimer; setASupprimer(null);
    const r = await appel(`/api/admin/ctf/defis/${cible.id}`, 'DELETE');
    if (r.ok) { notifier('Défi supprimé, avec ses résolutions.'); if (edition === cible.id) annuler(); await recharger(); } else notifier(r.data.erreur ?? 'Suppression impossible.', 'erreur');
  };
  const defiChoisi = saisie.defiId || defis[0]?.id || '';
  const ajouterResolution = async (e: React.FormEvent) => {
    e.preventDefault();
    const r = await appel('/api/admin/ctf/resolutions', 'POST', { defiId: defiChoisi, participant: saisie.participant });
    if (!r.ok) { setErrR(r.data.erreurs ?? {}); if (!r.data.erreurs) notifier(r.data.erreur ?? 'Enregistrement impossible.', 'erreur'); return; }
    setErrR({}); setSaisie(s => ({ ...s, participant: '' })); notifier('Points enregistrés.'); await chargerResolutions();
  };
  const retirer = async (id: string) => {
    const r = await appel(`/api/admin/ctf/resolutions/${id}`, 'DELETE');
    if (r.ok) { notifier('Résolution retirée.'); await chargerResolutions(); } else notifier(r.data.erreur ?? 'Action impossible.', 'erreur');
  };

  return <>
    <h2>Défis CTF</h2>
    <p className="sous">Les défis publiés s’affichent dans la section « Cyber Arena » du site. Quand un participant réussit un défi, enregistrez-le : le classement public se met à jour.</p>
    <Row className="g-4">
      <Col xl={7}>
        <div className="bloc">
          <h3>{edition ? 'Modifier le défi' : 'Nouveau défi'}</h3>
          <Form onSubmit={enregistrer} noValidate>
            <Row className="g-3">
              <Col xs={12}><Form.Label htmlFor="df-titre">Titre</Form.Label><Form.Control id="df-titre" value={form.titre} maxLength={100} isInvalid={!!err.titre} onChange={e => setForm(f => ({ ...f, titre: e.target.value }))} /><Form.Control.Feedback type="invalid">{err.titre}</Form.Control.Feedback></Col>
              <Col sm={5}><Form.Label htmlFor="df-cat">Catégorie</Form.Label><Form.Select id="df-cat" value={form.categorie} onChange={e => setForm(f => ({ ...f, categorie: e.target.value }))}>{DOMAINES.map(d => <option key={d.id} value={d.id}>{d.court}</option>)}</Form.Select></Col>
              <Col sm={4}><Form.Label htmlFor="df-diff">Difficulté</Form.Label><Form.Select id="df-diff" value={form.difficulte} onChange={e => setForm(f => ({ ...f, difficulte: e.target.value }))}>{Object.entries(DIFFICULTES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Form.Select></Col>
              <Col sm={3}><Form.Label htmlFor="df-pts">Points</Form.Label><Form.Control id="df-pts" type="number" min={1} max={1000} value={form.points} isInvalid={!!err.points} onChange={e => setForm(f => ({ ...f, points: e.target.value === '' ? 0 : Number(e.target.value) }))} /><Form.Control.Feedback type="invalid">{err.points}</Form.Control.Feedback></Col>
              <Col xs={12}><Form.Label htmlFor="df-desc">Énoncé <span className="text-brume">(facultatif, sans le drapeau)</span></Form.Label><Form.Control id="df-desc" as="textarea" rows={3} maxLength={600} value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} /></Col>
              <Col xs={12}><Form.Check id="df-publie" type="switch" label="Afficher sur le site" checked={form.publie} onChange={e => setForm(f => ({ ...f, publie: e.target.checked }))} /></Col>
              <Col xs={12} className="d-flex gap-2 flex-wrap">
                <Button type="submit" size="sm" className="btn-facette">{edition ? 'Enregistrer les modifications' : 'Ajouter le défi'}</Button>
                {edition && <Button variant="ligne" size="sm" onClick={annuler}>Annuler la modification</Button>}
              </Col>
            </Row>
          </Form>
        </div>
      </Col>
      <Col xl={5}>
        <div className="bloc">
          <h3>Classement actuel</h3>
          {classement.length ? <ol className="classement-admin">{classement.map((l, i) => <li key={l.participant}><span>{i + 1}.</span><b>{l.participant}</b><em>{l.points} pts</em><small>{l.defis} défi{l.defis > 1 ? 's' : ''}</small></li>)}</ol>
            : <p className="text-brume mb-0">Personne n’a encore de points. Enregistrez une première résolution.</p>}
        </div>
      </Col>
    </Row>

    <h3 className="mt-5">Défis</h3>
    <ul className="liste-gest mt-2">
      {defis.length ? defis.map(d => (
        <li key={d.id}>
          <div><b>{d.titre}</b><small>{nomDomaine(d.categorie)} · {DIFFICULTES[d.difficulte]} · {d.points} pts · <span className={`statut ${d.publie ? 'st-acceptee' : 'st-en_cours'}`}>{d.publie ? 'Affiché' : 'Masqué'}</span></small></div>
          <div className="act"><Button variant="ligne" size="sm" onClick={() => modifier(d)}>Modifier</Button><Button variant="ligne" size="sm" onClick={() => setASupprimer(d)}>Supprimer</Button></div>
        </li>
      )) : <li><small>Aucun défi. Ajoutez le premier avec le formulaire ci-dessus.</small></li>}
    </ul>

    <h3 className="mt-5">Enregistrer une résolution</h3>
    {defis.length ? <Form onSubmit={ajouterResolution} noValidate style={{ maxWidth: 760 }}>
      <Row className="g-3 align-items-end">
        <Col md={5}><Form.Label htmlFor="rs-defi">Défi réussi</Form.Label><Form.Select id="rs-defi" value={defiChoisi} onChange={e => setSaisie(s => ({ ...s, defiId: e.target.value }))}>{defis.map(d => <option key={d.id} value={d.id}>{d.titre} ({d.points} pts)</option>)}</Form.Select></Col>
        <Col md={4}><Form.Label htmlFor="rs-nom">Participant</Form.Label><Form.Control id="rs-nom" maxLength={60} value={saisie.participant} isInvalid={!!errR.participant} onChange={e => setSaisie(s => ({ ...s, participant: e.target.value }))} /><Form.Control.Feedback type="invalid">{errR.participant}</Form.Control.Feedback></Col>
        <Col md={3}><Button type="submit" size="sm" className="btn-facette w-100">Ajouter les points</Button></Col>
      </Row>
    </Form> : <p className="text-brume">Ajoutez d’abord un défi.</p>}
    <ul className="liste-gest">
      {resolutions.length ? resolutions.slice(0, 30).map(r => (
        <li key={r.id}><div><b>{r.participant}</b><small>{r.defiTitre} · {dateHeureFr(r.creeLe)}</small></div><div className="act"><Button variant="ligne" size="sm" onClick={() => retirer(r.id)}>Retirer</Button></div></li>
      )) : <li><small>Aucune résolution enregistrée.</small></li>}
    </ul>
    <ConfirmationModal ouvert={!!aSupprimer} titre="Supprimer ce défi ?" libelle="Supprimer" message="Ses résolutions seront supprimées aussi, et le classement sera recalculé." onConfirmer={supprimer} onAnnuler={() => setASupprimer(null)} />
  </>;
}

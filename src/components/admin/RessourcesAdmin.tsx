'use client';
import { useState } from 'react';
import { Button, Col, Form, Row } from 'react-bootstrap';
import { DOMAINES, NIVEAUX, TYPES_RESSOURCE, nomDomaine, nomNiveau } from '@/lib/data';
import type { Ressource } from '@/lib/db';
import { appel } from '@/lib/client';
import { useToast } from '../ToastProvider';
import ConfirmationModal from './ConfirmationModal';

const VIDE = { titre: '', url: '', categorie: DOMAINES[0].id, type: 'Cours', niveau: 'debutant', description: '' };

export default function RessourcesAdmin({ ressources, recharger }: { ressources: Ressource[]; recharger: () => Promise<void> }) {
  const notifier = useToast();
  const [form, setForm] = useState(VIDE);
  const [edition, setEdition] = useState<string | null>(null);
  const [err, setErr] = useState<Record<string, string>>({});
  const [aSupprimer, setASupprimer] = useState<Ressource | null>(null);
  const maj = (k: keyof typeof VIDE, v: string) => setForm(f => ({ ...f, [k]: v }));
  const annuler = () => { setEdition(null); setForm(VIDE); setErr({}); };
  const modifier = (r: Ressource) => { setEdition(r.id); setErr({}); setForm({ titre: r.titre, url: r.url, categorie: r.categorie, type: r.type, niveau: r.niveau, description: r.description }); document.getElementById('re-titre')?.focus(); };
  const enregistrer = async (e: React.FormEvent) => {
    e.preventDefault();
    const r = edition ? await appel(`/api/admin/ressources/${edition}`, 'PUT', form) : await appel('/api/admin/ressources', 'POST', form);
    if (!r.ok) { setErr(r.data.erreurs ?? {}); if (!r.data.erreurs) notifier(r.data.erreur ?? 'Enregistrement impossible.', 'erreur'); return; }
    notifier(edition ? 'Ressource modifiée.' : 'Ressource ajoutée.'); annuler(); await recharger();
  };
  const supprimer = async () => {
    if (!aSupprimer) return;
    const cible = aSupprimer; setASupprimer(null);
    const r = await appel(`/api/admin/ressources/${cible.id}`, 'DELETE');
    if (r.ok) { notifier('Ressource supprimée.'); if (edition === cible.id) annuler(); await recharger(); } else notifier(r.data.erreur ?? 'Suppression impossible.', 'erreur');
  };

  return <>
    <h2>Ressources</h2>
    <p className="sous">Des liens utiles pour apprendre : ils apparaissent dans la section « Ressources » du site, classés par domaine.</p>
    <Form onSubmit={enregistrer} noValidate style={{ maxWidth: 760 }}>
      <Row className="g-3">
        <Col xs={12}><Form.Label htmlFor="re-titre">Titre</Form.Label><Form.Control id="re-titre" value={form.titre} maxLength={120} isInvalid={!!err.titre} onChange={e => maj('titre', e.target.value)} /><Form.Control.Feedback type="invalid">{err.titre}</Form.Control.Feedback></Col>
        <Col xs={12}><Form.Label htmlFor="re-url">Lien</Form.Label><Form.Control id="re-url" type="url" inputMode="url" placeholder="https://" value={form.url} maxLength={300} isInvalid={!!err.url} onChange={e => maj('url', e.target.value)} /><Form.Control.Feedback type="invalid">{err.url}</Form.Control.Feedback></Col>
        <Col sm={4}><Form.Label htmlFor="re-cat">Domaine</Form.Label><Form.Select id="re-cat" value={form.categorie} onChange={e => maj('categorie', e.target.value)}>{DOMAINES.map(d => <option key={d.id} value={d.id}>{d.court}</option>)}</Form.Select></Col>
        <Col sm={4}><Form.Label htmlFor="re-type">Type</Form.Label><Form.Select id="re-type" value={form.type} onChange={e => maj('type', e.target.value)}>{TYPES_RESSOURCE.map(t => <option key={t}>{t}</option>)}</Form.Select></Col>
        <Col sm={4}><Form.Label htmlFor="re-niv">Niveau</Form.Label><Form.Select id="re-niv" value={form.niveau} onChange={e => maj('niveau', e.target.value)}>{NIVEAUX.map(n => <option key={n.id} value={n.id}>{n.court}</option>)}</Form.Select></Col>
        <Col xs={12}><Form.Label htmlFor="re-desc">Description <span className="text-brume">(facultatif)</span></Form.Label><Form.Control id="re-desc" as="textarea" rows={2} maxLength={240} value={form.description} onChange={e => maj('description', e.target.value)} /></Col>
        <Col xs={12} className="d-flex gap-2 flex-wrap">
          <Button type="submit" size="sm" className="btn-facette">{edition ? 'Enregistrer les modifications' : 'Ajouter la ressource'}</Button>
          {edition && <Button variant="ligne" size="sm" onClick={annuler}>Annuler la modification</Button>}
        </Col>
      </Row>
    </Form>
    <ul className="liste-gest">
      {ressources.length ? ressources.map(x => (
        <li key={x.id}>
          <div><b>{x.titre}</b><small>{x.type} · {nomDomaine(x.categorie)} · {nomNiveau(x.niveau)}</small><small className="text-break">{x.url}</small></div>
          <div className="act"><Button variant="ligne" size="sm" onClick={() => modifier(x)}>Modifier</Button><Button variant="ligne" size="sm" onClick={() => setASupprimer(x)}>Supprimer</Button></div>
        </li>
      )) : <li><small>Aucune ressource. Ajoutez la première avec le formulaire ci-dessus.</small></li>}
    </ul>
    <ConfirmationModal ouvert={!!aSupprimer} titre="Supprimer cette ressource ?" libelle="Supprimer" message="Elle disparaîtra aussi du site public." onConfirmer={supprimer} onAnnuler={() => setASupprimer(null)} />
  </>;
}

'use client';
import { useState } from 'react';
import { Button, Col, Form, Row } from 'react-bootstrap';
import { TYPES_EVT } from '@/lib/data';
import type { Evenement } from '@/lib/db';
import { appel } from '@/lib/client';
import { useToast } from '../ToastProvider';
import ConfirmationModal from './ConfirmationModal';
import ReboursAdmin from './ReboursAdmin';

const VIDE = { titre: '', type: 'Atelier', date: '', lieu: '', description: '' };
const dateFr = (iso: string) => { const d = new Date(iso + 'T00:00:00Z'); return isNaN(d.getTime()) ? '' : d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }); };

export default function EvenementsAdmin({ evenements, recharger }: { evenements: Evenement[]; recharger: () => Promise<void> }) {
  const notifier = useToast();
  const [form, setForm] = useState(VIDE);
  const [edition, setEdition] = useState<string | null>(null);
  const [err, setErr] = useState<Record<string, string>>({});
  const [aSupprimer, setASupprimer] = useState<Evenement | null>(null);

  const maj = (k: keyof typeof VIDE, v: string) => setForm(f => ({ ...f, [k]: v }));
  const annuler = () => { setEdition(null); setForm(VIDE); setErr({}); };
  const modifier = (e: Evenement) => { setEdition(e.id); setErr({}); setForm({ titre: e.titre, type: e.type, date: e.date, lieu: e.lieu, description: e.description }); document.getElementById('ev-titre')?.focus(); };

  const enregistrer = async (e: React.FormEvent) => {
    e.preventDefault();
    const r = edition ? await appel(`/api/admin/evenements/${edition}`, 'PUT', form) : await appel('/api/admin/evenements', 'POST', form);
    if (!r.ok) { setErr(r.data.erreurs ?? {}); if (!r.data.erreurs) notifier(r.data.erreur ?? 'Enregistrement impossible.', 'erreur'); return; }
    notifier(edition ? 'Événement modifié.' : 'Événement ajouté.'); annuler(); await recharger();
  };
  const supprimer = async () => {
    if (!aSupprimer) return;
    const r = await appel(`/api/admin/evenements/${aSupprimer.id}`, 'DELETE'); setASupprimer(null);
    if (r.ok) { notifier('Événement supprimé.'); if (edition === aSupprimer.id) annuler(); await recharger(); } else notifier(r.data.erreur ?? 'Suppression impossible.', 'erreur');
  };

  return (
    <>
      <h2>Événements</h2>
      <p className="sous">Ce que vous publiez ici apparaît dans la section « Événements » du site.</p>
      <ReboursAdmin />
      <Form onSubmit={enregistrer} noValidate style={{ maxWidth: 760 }}>
        <Row className="g-3">
          <Col xs={12}><Form.Label htmlFor="ev-titre">Titre</Form.Label><Form.Control id="ev-titre" value={form.titre} maxLength={120} isInvalid={!!err.titre} onChange={e => maj('titre', e.target.value)} /><Form.Control.Feedback type="invalid">{err.titre}</Form.Control.Feedback></Col>
          <Col sm={6}><Form.Label htmlFor="ev-type">Type</Form.Label><Form.Select id="ev-type" value={form.type} onChange={e => maj('type', e.target.value)}>{TYPES_EVT.map(t => <option key={t}>{t}</option>)}</Form.Select></Col>
          <Col sm={6}><Form.Label htmlFor="ev-date">Date <span className="text-brume">(facultatif)</span></Form.Label><Form.Control id="ev-date" type="date" value={form.date} isInvalid={!!err.date} onChange={e => maj('date', e.target.value)} /><Form.Control.Feedback type="invalid">{err.date}</Form.Control.Feedback></Col>
          <Col xs={12}><Form.Label htmlFor="ev-lieu">Lieu <span className="text-brume">(facultatif)</span></Form.Label><Form.Control id="ev-lieu" value={form.lieu} maxLength={80} onChange={e => maj('lieu', e.target.value)} /></Col>
          <Col xs={12}><Form.Label htmlFor="ev-desc">Description <span className="text-brume">(facultatif)</span></Form.Label><Form.Control id="ev-desc" as="textarea" rows={3} value={form.description} maxLength={300} onChange={e => maj('description', e.target.value)} /></Col>
          <Col xs={12} className="d-flex gap-2 flex-wrap">
            <Button type="submit" size="sm" className="btn-facette">{edition ? 'Enregistrer les modifications' : 'Ajouter l’événement'}</Button>
            {edition && <Button variant="ligne" size="sm" onClick={annuler}>Annuler la modification</Button>}
          </Col>
        </Row>
      </Form>
      <ul className="liste-gest">
        {evenements.length ? evenements.map(x => (
          <li key={x.id}>
            <div><b>{x.titre}</b><small>{x.type} · {x.date ? dateFr(x.date) : 'Date à confirmer'}{x.lieu ? ` · ${x.lieu}` : ''}</small></div>
            <div className="act"><Button variant="ligne" size="sm" onClick={() => modifier(x)}>Modifier</Button><Button variant="ligne" size="sm" onClick={() => setASupprimer(x)}>Supprimer</Button></div>
          </li>
        )) : <li><small>Aucun événement. Ajoutez le premier avec le formulaire ci-dessus.</small></li>}
      </ul>
      <ConfirmationModal ouvert={!!aSupprimer} titre="Supprimer cet événement ?" libelle="Supprimer" message="Il disparaîtra aussi du site public."
        onConfirmer={supprimer} onAnnuler={() => setASupprimer(null)} />
    </>
  );
}

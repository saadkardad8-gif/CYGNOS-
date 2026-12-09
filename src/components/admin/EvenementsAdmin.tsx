'use client';
import { useState } from 'react';
import { Button, Col, Form, Row } from 'react-bootstrap';
import { TYPES_EVT } from '@/lib/data';
import type { EvenementListe, Inscrit } from '@/lib/db';
import { appel } from '@/lib/client';
import { useToast } from '../ToastProvider';
import ConfirmationModal from './ConfirmationModal';

const VIDE = { titre: '', type: 'Atelier', date: '', lieu: '', description: '', places: '0' };
const dateFr = (iso: string) => { const d = new Date(iso + 'T00:00:00Z'); return isNaN(d.getTime()) ? '' : d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }); };

export default function EvenementsAdmin({ evenements, recharger }: { evenements: EvenementListe[]; recharger: () => Promise<void> }) {
  const notifier = useToast();
  const [form, setForm] = useState(VIDE);
  const [prevenir, setPrevenir] = useState(true);
  const [edition, setEdition] = useState<string | null>(null);
  const [err, setErr] = useState<Record<string, string>>({});
  const [aSupprimer, setASupprimer] = useState<EvenementListe | null>(null);
  const [liste, setListe] = useState<{ id: string; inscrits: Inscrit[] } | null>(null);
  const [inscritASupprimer, setInscritASupprimer] = useState<Inscrit | null>(null);

  const maj = (k: keyof typeof VIDE, v: string) => setForm(f => ({ ...f, [k]: v }));
  const annuler = () => { setEdition(null); setForm(VIDE); setErr({}); };
  const modifier = (e: EvenementListe) => { setEdition(e.id); setErr({}); setForm({ titre: e.titre, type: e.type, date: e.date, lieu: e.lieu, description: e.description, places: String(e.places) }); document.getElementById('ev-titre')?.focus(); };

  const enregistrer = async (e: React.FormEvent) => {
    e.preventDefault();
    const corps = { ...form, places: form.places.trim() === '' ? 0 : Number(form.places), ...(edition ? {} : { notifier: prevenir }) };
    const r = edition ? await appel(`/api/admin/evenements/${edition}`, 'PUT', corps) : await appel('/api/admin/evenements', 'POST', corps);
    if (!r.ok) { setErr(r.data.erreurs ?? {}); if (!r.data.erreurs) notifier(r.data.erreur ?? 'Enregistrement impossible.', 'erreur'); return; }
    const promus = Number((r.data as { promus?: number }).promus ?? 0);
    const notifies = (r.data as { notifies?: number | null }).notifies;
    notifier(!edition && notifies ? `Événement ajouté : ${notifies} abonné${notifies > 1 ? 's' : ''} aux notifications ${notifies > 1 ? 'ont été prévenus' : 'a été prévenu'}.` : edition ? (promus ? `Événement modifié : ${promus} personne${promus > 1 ? 's' : ''} de la liste d’attente ${promus > 1 ? 'sont inscrites' : 'est inscrite'}.` : 'Événement modifié.') : 'Événement ajouté.'); annuler(); await recharger();
  };
  const supprimer = async () => {
    if (!aSupprimer) return;
    const r = await appel(`/api/admin/evenements/${aSupprimer.id}`, 'DELETE'); setASupprimer(null);
    if (r.ok) { notifier('Événement supprimé.'); if (edition === aSupprimer.id) annuler(); if (liste?.id === aSupprimer.id) setListe(null); await recharger(); } else notifier(r.data.erreur ?? 'Suppression impossible.', 'erreur');
  };

  const voirInscrits = async (id: string) => {
    if (liste?.id === id) { setListe(null); return; }
    const r = await appel<{ inscrits: Inscrit[] }>(`/api/admin/evenements/${id}/inscrits`);
    if (r.ok) setListe({ id, inscrits: r.data.inscrits }); else notifier(r.data.erreur ?? 'Impossible de charger la liste.', 'erreur');
  };
  const retirerInscrit = async () => {
    if (!inscritASupprimer || !liste) return;
    const r = await appel(`/api/admin/evenements/${liste.id}/inscrits/${inscritASupprimer.id}`, 'DELETE'); setInscritASupprimer(null);
    if (r.ok) { const promus = Number((r.data as { promus?: number }).promus ?? 0); notifier(promus ? 'Inscription supprimée : la première personne de la liste d’attente prend la place.' : 'Inscription supprimée : la place est libérée.'); await voirInscritsApres(liste.id); await recharger(); } else notifier(r.data.erreur ?? 'Suppression impossible.', 'erreur');
  };
  const voirInscritsApres = async (id: string) => {
    const r = await appel<{ inscrits: Inscrit[] }>(`/api/admin/evenements/${id}/inscrits`);
    if (r.ok) setListe({ id, inscrits: r.data.inscrits });
  };

  return (
    <>
      <h2>Événements</h2>
      <p className="sous">Ce que vous publiez ici apparaît dans la section « Événements » du site.</p>
      <Form onSubmit={enregistrer} noValidate style={{ maxWidth: 760 }}>
        <Row className="g-3">
          <Col xs={12}><Form.Label htmlFor="ev-titre">Titre</Form.Label><Form.Control id="ev-titre" value={form.titre} maxLength={120} isInvalid={!!err.titre} onChange={e => maj('titre', e.target.value)} /><Form.Control.Feedback type="invalid">{err.titre}</Form.Control.Feedback></Col>
          <Col sm={6}><Form.Label htmlFor="ev-type">Type</Form.Label><Form.Select id="ev-type" value={form.type} onChange={e => maj('type', e.target.value)}>{TYPES_EVT.map(t => <option key={t}>{t}</option>)}</Form.Select></Col>
          <Col sm={6}><Form.Label htmlFor="ev-date">Date <span className="text-brume">(facultatif)</span></Form.Label><Form.Control id="ev-date" type="date" value={form.date} isInvalid={!!err.date} onChange={e => maj('date', e.target.value)} /><Form.Control.Feedback type="invalid">{err.date}</Form.Control.Feedback></Col>
          <Col sm={6}><Form.Label htmlFor="ev-places">Places à l’inscription en ligne</Form.Label><Form.Control id="ev-places" type="number" inputMode="numeric" min={0} max={500} value={form.places} isInvalid={!!err.places} aria-describedby="ev-places-aide" onChange={e => maj('places', e.target.value)} /><Form.Control.Feedback type="invalid">{err.places}</Form.Control.Feedback><Form.Text id="ev-places-aide" className="text-brume">0 = pas d’inscription. Sinon le bouton « Je participe » apparaît jusqu’à la date de l’événement. Quand c’est complet, les visiteurs rejoignent une liste d’attente : si une place se libère, le premier passe inscrit.</Form.Text></Col>
          <Col xs={12}><Form.Label htmlFor="ev-lieu">Lieu <span className="text-brume">(facultatif)</span></Form.Label><Form.Control id="ev-lieu" value={form.lieu} maxLength={80} onChange={e => maj('lieu', e.target.value)} /></Col>
          <Col xs={12}><Form.Label htmlFor="ev-desc">Description <span className="text-brume">(facultatif)</span></Form.Label><Form.Control id="ev-desc" as="textarea" rows={3} value={form.description} maxLength={300} onChange={e => maj('description', e.target.value)} /></Col>
          {!edition && <Col xs={12}><Form.Check id="ev-prevenir" type="checkbox" label="Prévenir les abonnés aux notifications du site" checked={prevenir} onChange={e => setPrevenir(e.target.checked)} /></Col>}
          <Col xs={12} className="d-flex gap-2 flex-wrap">
            <Button type="submit" size="sm" className="btn-facette">{edition ? 'Enregistrer les modifications' : 'Ajouter l’événement'}</Button>
            {edition && <Button variant="ligne" size="sm" onClick={annuler}>Annuler la modification</Button>}
          </Col>
        </Row>
      </Form>
      <ul className="liste-gest">
        {evenements.length ? evenements.map(x => (
          <li key={x.id}>
            <div><b>{x.titre}</b><small>{x.type} · {x.date ? dateFr(x.date) : 'Date à confirmer'}{x.lieu ? ` · ${x.lieu}` : ''}</small>{x.places > 0 && <small>Inscrits : {x.inscrits} sur {x.places} places{x.attente > 0 && <span className="evt-admin-complet"> · {x.attente} en attente</span>}</small>}</div>
            <div className="act">{x.places > 0 && <Button variant="ligne" size="sm" aria-expanded={liste?.id === x.id} onClick={() => voirInscrits(x.id)}>{liste?.id === x.id ? 'Masquer les inscrits' : `Inscrits (${x.inscrits}${x.attente ? ` + ${x.attente} en attente` : ''})`}</Button>}<Button variant="ligne" size="sm" onClick={() => modifier(x)}>Modifier</Button><Button variant="ligne" size="sm" onClick={() => setASupprimer(x)}>Supprimer</Button></div>
            {liste?.id === x.id && (
              <div className="inscrits">
                {liste.inscrits.length ? <>
                  <ul>{liste.inscrits.map(i => <li key={i.id}><span><b>{i.nom}</b> <small>{i.email}</small>{i.attente && <small className="evt-admin-complet"> · en attente</small>}</span><Button variant="ligne" size="sm" onClick={() => setInscritASupprimer(i)} aria-label={`Supprimer l’inscription de ${i.nom}`}>Retirer</Button></li>)}</ul>
                  <a className="btn btn-ligne btn-sm" href={`/api/admin/evenements/${x.id}/inscrits/export`}>Télécharger la liste (CSV)</a>
                </> : <small>Personne ne s’est encore inscrit.</small>}
              </div>
            )}
          </li>
        )) : <li><small>Aucun événement. Ajoutez le premier avec le formulaire ci-dessus.</small></li>}
      </ul>
      <ConfirmationModal ouvert={!!inscritASupprimer} titre="Retirer cette inscription ?" libelle="Retirer" message={`${inscritASupprimer?.nom ?? ''} ne sera plus inscrit(e) et sa place sera libérée.`}
        onConfirmer={retirerInscrit} onAnnuler={() => setInscritASupprimer(null)} />
      <ConfirmationModal ouvert={!!aSupprimer} titre="Supprimer cet événement ?" libelle="Supprimer" message="Il disparaîtra aussi du site public, avec la liste de ses inscrits."
        onConfirmer={supprimer} onAnnuler={() => setASupprimer(null)} />
    </>
  );
}

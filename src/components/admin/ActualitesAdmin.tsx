'use client';
import { useState } from 'react';
import { Button, Col, Form, Row } from 'react-bootstrap';
import type { Actualite } from '@/lib/db';
import { appel } from '@/lib/client';
import { useToast } from '../ToastProvider';
import ConfirmationModal from './ConfirmationModal';

const VIDE = { titre: '', contenu: '', publie: true };
const dateFr = (iso: string) => { const d = new Date(iso); return isNaN(d.getTime()) ? '' : d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }); };

export default function ActualitesAdmin({ actualites, recharger }: { actualites: Actualite[]; recharger: () => Promise<void> }) {
  const notifier = useToast();
  const [form, setForm] = useState(VIDE);
  const [edition, setEdition] = useState<string | null>(null);
  const [err, setErr] = useState<Record<string, string>>({});
  const [aSupprimer, setASupprimer] = useState<Actualite | null>(null);

  const annuler = () => { setEdition(null); setForm(VIDE); setErr({}); };
  const modifier = (a: Actualite) => { setEdition(a.id); setErr({}); setForm({ titre: a.titre, contenu: a.contenu, publie: a.publie }); document.getElementById('ac-titre')?.focus(); };
  const enregistrer = async (e: React.FormEvent) => {
    e.preventDefault();
    const r = edition ? await appel(`/api/admin/actualites/${edition}`, 'PUT', form) : await appel('/api/admin/actualites', 'POST', form);
    if (!r.ok) { setErr(r.data.erreurs ?? {}); if (!r.data.erreurs) notifier(r.data.erreur ?? 'Enregistrement impossible.', 'erreur'); return; }
    notifier(edition ? 'Actualité modifiée.' : form.publie ? 'Actualité publiée.' : 'Brouillon enregistré.'); annuler(); await recharger();
  };
  const supprimer = async () => {
    if (!aSupprimer) return;
    const cible = aSupprimer; setASupprimer(null);
    const r = await appel(`/api/admin/actualites/${cible.id}`, 'DELETE');
    if (r.ok) { notifier('Actualité supprimée.'); if (edition === cible.id) annuler(); await recharger(); } else notifier(r.data.erreur ?? 'Suppression impossible.', 'erreur');
  };

  return <>
    <h2>Actualités</h2>
    <p className="sous">Les actualités publiées apparaissent dans la section « Actualités » du site. Un brouillon reste visible ici seulement.</p>
    <Form onSubmit={enregistrer} noValidate style={{ maxWidth: 760 }}>
      <Row className="g-3">
        <Col xs={12}><Form.Label htmlFor="ac-titre">Titre</Form.Label><Form.Control id="ac-titre" value={form.titre} maxLength={120} isInvalid={!!err.titre} onChange={e => setForm(f => ({ ...f, titre: e.target.value }))} /><Form.Control.Feedback type="invalid">{err.titre}</Form.Control.Feedback></Col>
        <Col xs={12}><Form.Label htmlFor="ac-contenu">Texte</Form.Label><Form.Control id="ac-contenu" as="textarea" rows={5} value={form.contenu} maxLength={2000} isInvalid={!!err.contenu} onChange={e => setForm(f => ({ ...f, contenu: e.target.value }))} /><Form.Control.Feedback type="invalid">{err.contenu}</Form.Control.Feedback><span className="compteur">{form.contenu.length} / 2000 caractères</span></Col>
        <Col xs={12}><Form.Check id="ac-publie" type="switch" label="Publier sur le site" checked={form.publie} onChange={e => setForm(f => ({ ...f, publie: e.target.checked }))} /></Col>
        <Col xs={12} className="d-flex gap-2 flex-wrap">
          <Button type="submit" size="sm" className="btn-facette">{edition ? 'Enregistrer les modifications' : form.publie ? 'Publier l’actualité' : 'Enregistrer le brouillon'}</Button>
          {edition && <Button variant="ligne" size="sm" onClick={annuler}>Annuler la modification</Button>}
        </Col>
      </Row>
    </Form>
    <ul className="liste-gest">
      {actualites.length ? actualites.map(a => (
        <li key={a.id}>
          <div><b>{a.titre}</b><small>{dateFr(a.creeLe)}{a.auteur ? ` · ${a.auteur}` : ''} · <span className={`statut ${a.publie ? 'st-acceptee' : 'st-en_cours'}`}>{a.publie ? 'Publiée' : 'Brouillon'}</span></small></div>
          <div className="act"><Button variant="ligne" size="sm" onClick={() => modifier(a)}>Modifier</Button><Button variant="ligne" size="sm" onClick={() => setASupprimer(a)}>Supprimer</Button></div>
        </li>
      )) : <li><small>Aucune actualité. Rédigez la première avec le formulaire ci-dessus.</small></li>}
    </ul>
    <ConfirmationModal ouvert={!!aSupprimer} titre="Supprimer cette actualité ?" libelle="Supprimer" message="Elle disparaîtra aussi du site public." onConfirmer={supprimer} onAnnuler={() => setASupprimer(null)} />
  </>;
}

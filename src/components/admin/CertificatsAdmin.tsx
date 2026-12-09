'use client';
import { useState } from 'react';
import { Badge, Button, Col, Form, Row } from 'react-bootstrap';
import type { Certificat, Membre } from '@/lib/db';
import { appel } from '@/lib/client';
import { aujourdhuiMaroc } from '@/lib/dates';
import { useToast } from '../ToastProvider';
import ConfirmationModal from './ConfirmationModal';

const vide = () => ({ nom: '', formation: '', details: '', dateDelivrance: aujourdhuiMaroc() });
const dateFr = (iso: string) => new Date(iso + 'T00:00:00Z').toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

export default function CertificatsAdmin({ certificats, equipe, recharger }: { certificats: Certificat[]; equipe: Membre[]; recharger: () => Promise<void> }) {
  const notifier = useToast();
  const [form, setForm] = useState(vide);
  const [edition, setEdition] = useState<string | null>(null);
  const [err, setErr] = useState<Record<string, string>>({});
  const [aSupprimer, setASupprimer] = useState<Certificat | null>(null);
  const [recherche, setRecherche] = useState('');
  const maj = (k: keyof ReturnType<typeof vide>, v: string) => setForm(f => ({ ...f, [k]: v }));
  const annuler = () => { setEdition(null); setForm(vide()); setErr({}); };
  const modifier = (c: Certificat) => { setEdition(c.id); setErr({}); setForm({ nom: c.nom, formation: c.formation, details: c.details, dateDelivrance: c.dateDelivrance }); document.getElementById('ce-nom')?.focus(); };

  const enregistrer = async (e: React.FormEvent) => {
    e.preventDefault();
    const r = edition ? await appel(`/api/admin/certificats/${edition}`, 'PUT', form) : await appel('/api/admin/certificats', 'POST', form);
    if (!r.ok) { setErr(r.data.erreurs ?? {}); if (!r.data.erreurs) notifier(r.data.erreur ?? 'Enregistrement impossible.', 'erreur'); return; }
    notifier(edition ? 'Certificat modifié.' : 'Certificat créé. Son code figure dans la liste ci-dessous.');
    annuler(); await recharger();
  };
  const basculer = async (c: Certificat) => {
    const r = await appel(`/api/admin/certificats/${c.id}`, 'PUT', { nom: c.nom, formation: c.formation, details: c.details, dateDelivrance: c.dateDelivrance, revoque: !c.revoque });
    if (r.ok) { notifier(c.revoque ? 'Certificat rétabli.' : 'Certificat révoqué : la vérification le refusera.'); await recharger(); } else notifier(r.data.erreur ?? 'Action impossible.', 'erreur');
  };
  const supprimer = async () => {
    if (!aSupprimer) return;
    const cible = aSupprimer; setASupprimer(null);
    const r = await appel(`/api/admin/certificats/${cible.id}`, 'DELETE');
    if (r.ok) { notifier('Certificat supprimé.'); if (edition === cible.id) annuler(); await recharger(); } else notifier(r.data.erreur ?? 'Suppression impossible.', 'erreur');
  };
  const lien = (c: Certificat) => `${location.origin}/certificat/${c.code}`;
  const copier = async (texte: string, message: string) => {
    try { await navigator.clipboard.writeText(texte); notifier(message); } catch { notifier('Copie impossible : sélectionnez le texte à la main.', 'erreur'); }
  };
  const q = recherche.trim().toLowerCase();
  const visibles = q ? certificats.filter(c => `${c.nom} ${c.formation} ${c.code}`.toLowerCase().includes(q)) : certificats;

  return <>
    <h2>Certificats</h2>
    <p className="sous">Chaque certificat reçoit un code unique. Quiconque le détient peut le vérifier sur la page publique « /certificat ». Donnez le code ou le lien au membre.</p>
    <Form onSubmit={enregistrer} noValidate style={{ maxWidth: 760 }}>
      <Row className="g-3">
        <Col xs={12}>
          <Form.Label htmlFor="ce-nom">Nom du membre</Form.Label>
          <Form.Control id="ce-nom" value={form.nom} maxLength={80} list="ce-equipe" autoComplete="off" isInvalid={!!err.nom} onChange={e => maj('nom', e.target.value)} />
          <datalist id="ce-equipe">{equipe.map(m => <option key={m.id} value={m.nom} />)}</datalist>
          <Form.Control.Feedback type="invalid">{err.nom}</Form.Control.Feedback>
        </Col>
        <Col xs={12}><Form.Label htmlFor="ce-formation">Formation suivie</Form.Label><Form.Control id="ce-formation" value={form.formation} maxLength={120} isInvalid={!!err.formation} placeholder="Ex. Initiation à Linux et à la ligne de commande" onChange={e => maj('formation', e.target.value)} /><Form.Control.Feedback type="invalid">{err.formation}</Form.Control.Feedback></Col>
        <Col sm={5}><Form.Label htmlFor="ce-date">Date de délivrance</Form.Label><Form.Control id="ce-date" type="date" value={form.dateDelivrance} max={aujourdhuiMaroc()} isInvalid={!!err.dateDelivrance} onChange={e => maj('dateDelivrance', e.target.value)} /><Form.Control.Feedback type="invalid">{err.dateDelivrance}</Form.Control.Feedback></Col>
        <Col sm={7}><Form.Label htmlFor="ce-details">Précisions <span className="text-brume">(facultatif)</span></Form.Label><Form.Control id="ce-details" value={form.details} maxLength={200} placeholder="Ex. 12 heures, mention très bien" isInvalid={!!err.details} onChange={e => maj('details', e.target.value)} /><Form.Control.Feedback type="invalid">{err.details}</Form.Control.Feedback></Col>
        <Col xs={12} className="d-flex gap-2 flex-wrap">
          <Button type="submit" size="sm" className="btn-facette">{edition ? 'Enregistrer les modifications' : 'Créer le certificat'}</Button>
          {edition && <Button variant="ligne" size="sm" onClick={annuler}>Annuler la modification</Button>}
        </Col>
      </Row>
    </Form>

    {certificats.length > 4 && <Form.Control className="mt-4" style={{ maxWidth: 360 }} type="search" aria-label="Rechercher un certificat" placeholder="Rechercher un nom, une formation ou un code" value={recherche} onChange={e => setRecherche(e.target.value)} />}
    <ul className="liste-gest">
      {visibles.length ? visibles.map(c => (
        <li key={c.id}>
          <div>
            <b>{c.nom} {c.revoque && <Badge bg="warning" text="dark">Révoqué</Badge>}</b>
            <small>{c.formation} · {dateFr(c.dateDelivrance)}</small>
            <small className="text-break" style={{ fontFamily: 'var(--font-mono)' }}>{c.code}</small>
          </div>
          <div className="act">
            <Button variant="ligne" size="sm" onClick={() => copier(c.code, 'Code copié.')}>Copier le code</Button>
            <Button variant="ligne" size="sm" onClick={() => copier(lien(c), 'Lien copié.')}>Copier le lien</Button>
            <Button variant="ligne" size="sm" onClick={() => modifier(c)}>Modifier</Button>
            <Button variant="ligne" size="sm" onClick={() => basculer(c)}>{c.revoque ? 'Rétablir' : 'Révoquer'}</Button>
            <Button variant="ligne" size="sm" onClick={() => setASupprimer(c)}>Supprimer</Button>
          </div>
        </li>
      )) : <li><small>{certificats.length ? 'Aucun résultat.' : 'Aucun certificat. Créez le premier avec le formulaire ci-dessus.'}</small></li>}
    </ul>
    <ConfirmationModal ouvert={!!aSupprimer} titre="Supprimer ce certificat ?" libelle="Supprimer" message="Son code ne pourra plus être vérifié. Pour l’invalider tout en gardant une trace, utilisez plutôt « Révoquer »." onConfirmer={supprimer} onAnnuler={() => setASupprimer(null)} />
  </>;
}

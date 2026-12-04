'use client';

import { useEffect, useState } from 'react';
import { Button, Col, Form, Row } from 'react-bootstrap';
import type { Membre } from '@/lib/db';
import { useToast } from '../ToastProvider';
import ConfirmationModal from './ConfirmationModal';

type Compte = { id: string; membreId: string; nom: string; role: string; identifiant: string; email: string; creeLe: string };
const EMAILS_BUREAU: Record<string, string> = {
  'mehdi boutaibi': 'mehdi.boutaibi@edu.isga.ma',
  'lahcen aitibourek': 'lahcen.aitibourek@isga.ma',
  'ismail el karmani': 'ismail.elkarmani@edu.isga.ma',
  'el karmani ismail': 'ismail.elkarmani@edu.isga.ma',
  'saad kardad': 'saad.kardad@edu.isga.ma',
  'zakariyaa raoudi': 'zakariyaa.raoudi@edu.isga.ma'
};
const cleNom = (nom: string) => nom.trim().toLocaleLowerCase('fr');

export default function ComptesAdmin({ equipe }: { equipe: Membre[] }) {
  const notifier = useToast();
  const [comptes, setComptes] = useState<Compte[]>([]);
  const [membreId, setMembreId] = useState('');
  const [email, setEmail] = useState('');
  const [motDePasse, setMotDePasse] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [chargement, setChargement] = useState(true);
  const [envoi, setEnvoi] = useState(false);
  const [aSupprimer, setASupprimer] = useState<Compte | null>(null);

  const recharger = async () => {
    try {
      const r = await fetch('/api/admin/comptes', { credentials: 'same-origin', cache: 'no-store' });
      const data = await r.json();
      if (!r.ok) { notifier(data.erreur ?? 'Chargement des comptes impossible.', 'erreur'); return; }
      setComptes(data.comptes ?? []);
    } catch { notifier('Impossible de joindre le serveur.', 'erreur'); }
    finally { setChargement(false); }
  };
  useEffect(() => { void recharger(); }, []);

  const disponibles = equipe.filter(m => !comptes.some(c => c.membreId === m.id));
  const membreChoisi = membreId || disponibles[0]?.id || '';
  const membreSelectionne = equipe.find(m => m.id === membreChoisi);
  const emailPropose = membreSelectionne ? EMAILS_BUREAU[cleNom(membreSelectionne.nom)] ?? '' : '';
  const ajouter = async (e: React.FormEvent) => {
    e.preventDefault();
    if (motDePasse !== confirmation) { notifier('Les mots de passe ne correspondent pas.', 'erreur'); return; }
    setEnvoi(true);
    try {
      const r = await fetch('/api/admin/comptes', {
        method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ membreId: membreChoisi, email: email || emailPropose, motDePasse })
      });
      const data = await r.json();
      if (!r.ok) { notifier(data.erreur ?? 'Création du compte impossible.', 'erreur'); return; }
      notifier('Compte individuel créé. Le mot de passe n’est pas conservé dans l’interface.');
      setEmail(''); setMotDePasse(''); setConfirmation(''); setMembreId(''); await recharger();
    } catch { notifier('Impossible de joindre le serveur.', 'erreur'); }
    finally { setEnvoi(false); }
  };
  const supprimer = async () => {
    if (!aSupprimer) return;
    const cible = aSupprimer; setASupprimer(null);
    try {
      const r = await fetch(`/api/admin/comptes/${cible.id}`, { method: 'DELETE', credentials: 'same-origin' });
      const data = await r.json();
      if (!r.ok) { notifier(data.erreur ?? 'Suppression impossible.', 'erreur'); return; }
      notifier(`Compte de ${cible.nom} supprimé.`); await recharger();
    } catch { notifier('Impossible de joindre le serveur.', 'erreur'); }
  };

  return <>
    <h2>Comptes du bureau</h2>
    <p className="sous">Un identifiant composé du nom et du prénom, avec un mot de passe personnel par membre. Les mots de passe sont hachés avant stockage.</p>
    <div className="bloc mb-4" style={{ maxWidth: 760 }}>
      <h3>Créer un accès individuel</h3>
      {disponibles.length ? <Form onSubmit={ajouter}>
        <Row className="g-3">
          <Col xs={12}><Form.Label htmlFor="compte-membre">Membre du bureau</Form.Label>
            <Form.Select id="compte-membre" required value={membreChoisi} onChange={e => { setMembreId(e.target.value); setEmail(''); }}>
              {disponibles.map(m => <option value={m.id} key={m.id}>{m.nom} — {m.role}</option>)}
            </Form.Select>
          </Col>
          <Col md={6}><Form.Label>Identifiant de connexion</Form.Label>
            <Form.Control plaintext readOnly value={equipe.find(m => m.id === membreChoisi)?.nom ?? ''} aria-describedby="identifiant-aide" />
            <Form.Text id="identifiant-aide" className="text-brume">Le nom et le prénom complets du membre serviront à la connexion.</Form.Text>
          </Col>
          <Col md={6}><Form.Label htmlFor="compte-email">E-mail associé</Form.Label>
            <Form.Control id="compte-email" type="email" autoComplete="email" required maxLength={254} value={email || emailPropose} onChange={e => setEmail(e.target.value)} />
          </Col>
          <Col md={6}><Form.Label htmlFor="compte-mdp">Mot de passe personnel</Form.Label>
            <Form.Control id="compte-mdp" type="password" autoComplete="new-password" required minLength={14} maxLength={128} value={motDePasse} onChange={e => setMotDePasse(e.target.value)} />
            <Form.Text className="text-brume">14 caractères minimum. Fais-le saisir par le membre concerné.</Form.Text>
          </Col>
          <Col md={6}><Form.Label htmlFor="compte-mdp-confirm">Confirmer le mot de passe</Form.Label>
            <Form.Control id="compte-mdp-confirm" type="password" autoComplete="new-password" required minLength={14} maxLength={128} value={confirmation} onChange={e => setConfirmation(e.target.value)} />
          </Col>
          <Col xs={12}><Button type="submit" className="btn-facette" size="sm" disabled={envoi}>{envoi ? 'Création…' : 'Créer le compte'}</Button></Col>
        </Row>
      </Form> : <p className="text-brume mb-0">Tous les membres de l’équipe ont déjà un compte, ou aucun membre n’a encore été ajouté.</p>}
    </div>
    <h3>Accès existants</h3>
    {chargement ? <p role="status">Chargement…</p> : <ul className="liste-gest">
      {comptes.length ? comptes.map(c => <li key={c.id}>
        <div><b>{c.nom}</b><small>{c.role} · Identifiant : {c.identifiant} · {c.email}</small></div>
        <div className="act"><Button variant="ligne" size="sm" onClick={() => setASupprimer(c)}>Révoquer l’accès</Button></div>
      </li>) : <li><small>Aucun compte individuel pour le moment.</small></li>}
    </ul>}
    <ConfirmationModal ouvert={!!aSupprimer} titre="Révoquer ce compte ?" libelle="Révoquer l’accès"
      message={`Le compte de ${aSupprimer?.nom ?? 'ce membre'} sera supprimé et ses sessions actives seront invalidées.`}
      onConfirmer={supprimer} onAnnuler={() => setASupprimer(null)} />
  </>;
}

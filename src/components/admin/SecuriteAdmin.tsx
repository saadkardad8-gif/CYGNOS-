'use client';
import { useCallback, useEffect, useState } from 'react';
import { Badge, Button, Col, Form, Row, Table } from 'react-bootstrap';
import type { Constat } from '@/lib/db';
import { appel } from '@/lib/client';
import { NIVEAUX_CONSTAT, STATUTS_CONSTAT } from '@/lib/data';
import { useToast } from '../ToastProvider';
import ConfirmationModal from './ConfirmationModal';

const VIDE = { titre: '', niveau: 'moyen', cible: '', testeur: '', description: '', correctif: '', statut: 'a_traiter' };
const COULEUR: Record<string, string> = { critique: 'danger', eleve: 'danger', moyen: 'warning', faible: 'secondary', info: 'secondary' };
const nomNiveau = (id: string) => NIVEAUX_CONSTAT.find(n => n[0] === id)?.[1] ?? id;
const nomStatut = (id: string) => STATUTS_CONSTAT.find(n => n[0] === id)?.[1] ?? id;

const REGLES = [
  'Testez uniquement une copie locale du site, fournie par le webmaster avec des données fictives. Jamais le site en ligne.',
  'N’utilisez aucune donnée réelle : ni vrais e-mails de membres, ni vraies candidatures, ni mots de passe réels.',
  'Pas d’attaque par déni de service ni de force brute massive, même en local sur la machine d’un autre membre.',
  'Les services tiers (Railway, GitHub, Brevo, Gmail) sont hors périmètre.',
  'Signalez chaque faille sur la fiche ci-dessous avant d’en parler ailleurs, et ne la partagez pas avant sa correction.'
];

const ZAP: readonly (readonly [string, string, string])[] = [
  ['CSP : script-src unsafe-inline', 'Moyen', 'Réel, connu. Accepté pour l’instant : Next.js injecte des scripts en ligne. Correctif prévu : CSP avec nonce.'],
  ['CSP : style-src unsafe-inline', 'Moyen', 'Réel, risque faible (injection de style). Nécessaire à Bootstrap et à Next.js.'],
  ['Private IP Disclosure (192.168.1.10)', 'Faible', 'Faux positif : adresses d’exemple d’une bibliothèque tierce dans un fichier JavaScript public.'],
  ['Content-Type manquant, commentaires, application moderne, User Agent Fuzzer', 'Info', 'Sans risque.']
];

const MANUELLES: readonly (readonly [string, string])[] = [
  ['33 routes API, dont toutes les routes admin, sans session (GET, POST, PUT, DELETE)', 'Conforme : refus 401, 403 ou 405 partout'],
  ['Formulaire de contact envoyé depuis une autre origine (CSRF)', 'Conforme : 403'],
  ['Accès à /.env, /.git/config, /package.json, à la base de données, chemins avec « .. »', 'Conforme : 404 partout'],
  ['12 connexions admin avec un mauvais mot de passe', 'Conforme : blocage 429 dès la 5e tentative'],
  ['En-têtes de sécurité', 'Conformes : HSTS, X-Frame-Options, nosniff, Referrer-Policy, Permissions-Policy, CSP'],
  ['Alerte e-mail à la connexion depuis un nouvel appareil', 'Conforme : 1 e-mail pour un appareil inconnu, aucun pour un appareil connu']
];

const PROGRAMME: readonly (readonly [string, readonly string[]])[] = [
  ['Contrôle d’accès', ['Un rôle limité peut-il ouvrir les onglets d’un autre rôle en appelant directement l’API ?', 'Peut-on modifier ou supprimer un élément en changeant son numéro dans l’URL ?']],
  ['Authentification et sessions', ['Le cookie de session est-il HttpOnly, Secure et SameSite en production ?', 'Une session reste-t-elle valable après déconnexion ou changement de mot de passe ?', 'Le message d’erreur et le temps de réponse sont-ils identiques pour un e-mail connu et inconnu ?']],
  ['Injection et XSS', ['Du HTML ou du JavaScript saisi dans le formulaire de contact, la candidature, la fiche d’un membre, les actualités ou les ressources s’affiche-t-il tel quel dans l’espace admin ?', 'Des apostrophes et caractères spéciaux provoquent-ils une erreur SQL ?']],
  ['Configuration et exposition', ['Les messages d’erreur révèlent-ils des chemins, des versions ou des traces ?', 'La base ou une sauvegarde est-elle accessible par une URL ?']],
  ['Données et vie privée', ['Les e-mails et messages des candidats sont-ils visibles uniquement après connexion admin ?', 'L’export des candidatures est-il réservé aux rôles autorisés ?']],
  ['Chaîne d’approvisionnement', ['« npm audit » signale-t-il des failles connues ?', 'Le dépôt GitHub contient-il des secrets dans son historique ?']],
  ['Fonctions récentes', ['L’alerte « nouvel appareil » se déclenche-t-elle avec un autre navigateur et la navigation privée ?', 'Peut-on provoquer l’envoi de nombreux e-mails de confirmation vers une même adresse ?']]
];

export default function SecuriteAdmin() {
  const notifier = useToast();
  const [constats, setConstats] = useState<Constat[] | null>(null);
  const [form, setForm] = useState(VIDE);
  const [edition, setEdition] = useState<string | null>(null);
  const [err, setErr] = useState<Record<string, string>>({});
  const [aSupprimer, setASupprimer] = useState<Constat | null>(null);
  const maj = (k: keyof typeof VIDE, v: string) => setForm(f => ({ ...f, [k]: v }));

  const charger = useCallback(async () => {
    const r = await appel<{ constats: Constat[] }>('/api/admin/securite/constats');
    if (r.ok) setConstats(r.data.constats); else notifier('Les constats n’ont pas pu être chargés.', 'erreur');
  }, [notifier]);
  useEffect(() => { void charger(); }, [charger]);

  const annuler = () => { setEdition(null); setForm(VIDE); setErr({}); };
  const modifier = (c: Constat) => {
    setEdition(c.id); setErr({});
    setForm({ titre: c.titre, niveau: c.niveau, cible: c.cible, testeur: c.testeur, description: c.description, correctif: c.correctif, statut: c.statut });
    document.getElementById('sc-titre')?.focus();
  };
  const enregistrer = async (e: React.FormEvent) => {
    e.preventDefault();
    const r = edition ? await appel(`/api/admin/securite/constats/${edition}`, 'PUT', form) : await appel('/api/admin/securite/constats', 'POST', form);
    if (!r.ok) { setErr(r.data.erreurs ?? {}); if (!r.data.erreurs) notifier(r.data.erreur ?? 'Enregistrement impossible.', 'erreur'); return; }
    notifier(edition ? 'Constat modifié.' : 'Constat ajouté.'); annuler(); await charger();
  };
  const supprimer = async () => {
    if (!aSupprimer) return;
    const cible = aSupprimer; setASupprimer(null);
    const r = await appel(`/api/admin/securite/constats/${cible.id}`, 'DELETE');
    if (r.ok) { notifier('Constat supprimé.'); if (edition === cible.id) annuler(); await charger(); } else notifier(r.data.erreur ?? 'Suppression impossible.', 'erreur');
  };
  const ouverts = (constats ?? []).filter(c => c.statut === 'a_traiter' || c.statut === 'en_cours').length;

  return <>
    <h2>Test d’intrusion et sécurité</h2>
    <p className="sous">Plan du test fait par les membres du club, résultats du scan OWASP ZAP et fiche des failles trouvées. Cette page est réservée au bureau : ne la partagez pas.</p>

    <div className="bloc mb-4 h-auto">
      <h3>Règles du test</h3>
      <ul className="mb-0">{REGLES.map(r => <li key={r}>{r}</li>)}</ul>
    </div>

    <div className="bloc mb-4 h-auto">
      <h3>Scan OWASP ZAP du 6 décembre 2026</h3>
      <p className="text-brume">ZAP 2.16.1 sur une copie locale : 0 alerte élevée, 2 moyennes, 1 faible, 4 informatives. Le scan n’était pas connecté : il ne remplace pas le test des membres.</p>
      <Table responsive className="mb-0 align-middle" style={{ minWidth: 560 }}>
        <thead><tr><th>Alerte</th><th>Risque</th><th>Décision</th></tr></thead>
        <tbody>{ZAP.map(([a, r, d]) => <tr key={a}><td>{a}</td><td>{r}</td><td>{d}</td></tr>)}</tbody>
      </Table>
    </div>

    <div className="bloc mb-4 h-auto">
      <h3>Vérifications manuelles déjà faites</h3>
      <Table responsive className="mb-0 align-middle" style={{ minWidth: 560 }}>
        <thead><tr><th>Contrôle</th><th>Résultat</th></tr></thead>
        <tbody>{MANUELLES.map(([a, b]) => <tr key={a}><td>{a}</td><td>{b}</td></tr>)}</tbody>
      </Table>
    </div>

    <div className="bloc mb-4 h-auto">
      <h3>Programme pour les membres</h3>
      {PROGRAMME.map(([domaine, questions]) => (
        <div key={domaine} className="mb-3">
          <b>{domaine}</b>
          <ul className="mb-0">{questions.map(q => <li key={q}>{q}</li>)}</ul>
        </div>
      ))}
    </div>

    <h3 className="mt-5">Fiche de constat {constats && <small className="text-brume">({ouverts} à traiter)</small>}</h3>
    <p className="text-brume">Une ligne par faille. N’écrivez ni mot de passe, ni donnée personnelle réelle : décrivez seulement comment la reproduire.</p>
    <Form onSubmit={enregistrer} noValidate style={{ maxWidth: 760 }}>
      <Row className="g-3">
        <Col xs={12}><Form.Label htmlFor="sc-titre">Titre</Form.Label><Form.Control id="sc-titre" value={form.titre} maxLength={120} isInvalid={!!err.titre} onChange={e => maj('titre', e.target.value)} /><Form.Control.Feedback type="invalid">{err.titre}</Form.Control.Feedback></Col>
        <Col sm={6}><Form.Label htmlFor="sc-niveau">Niveau</Form.Label><Form.Select id="sc-niveau" value={form.niveau} onChange={e => maj('niveau', e.target.value)}>{NIVEAUX_CONSTAT.map(([id, nom]) => <option key={id} value={id}>{nom}</option>)}</Form.Select></Col>
        <Col sm={6}><Form.Label htmlFor="sc-statut">Statut</Form.Label><Form.Select id="sc-statut" value={form.statut} onChange={e => maj('statut', e.target.value)}>{STATUTS_CONSTAT.map(([id, nom]) => <option key={id} value={id}>{nom}</option>)}</Form.Select></Col>
        <Col sm={6}><Form.Label htmlFor="sc-cible">Page ou route <span className="text-brume">(facultatif)</span></Form.Label><Form.Control id="sc-cible" value={form.cible} maxLength={160} isInvalid={!!err.cible} onChange={e => maj('cible', e.target.value)} /><Form.Control.Feedback type="invalid">{err.cible}</Form.Control.Feedback></Col>
        <Col sm={6}><Form.Label htmlFor="sc-testeur">Testeur <span className="text-brume">(facultatif)</span></Form.Label><Form.Control id="sc-testeur" value={form.testeur} maxLength={80} isInvalid={!!err.testeur} onChange={e => maj('testeur', e.target.value)} /><Form.Control.Feedback type="invalid">{err.testeur}</Form.Control.Feedback></Col>
        <Col xs={12}><Form.Label htmlFor="sc-desc">Comment la reproduire et quel impact <span className="text-brume">(facultatif)</span></Form.Label><Form.Control id="sc-desc" as="textarea" rows={4} maxLength={1200} isInvalid={!!err.description} value={form.description} onChange={e => maj('description', e.target.value)} /><Form.Control.Feedback type="invalid">{err.description}</Form.Control.Feedback></Col>
        <Col xs={12}><Form.Label htmlFor="sc-corr">Correctif proposé <span className="text-brume">(facultatif)</span></Form.Label><Form.Control id="sc-corr" as="textarea" rows={2} maxLength={600} isInvalid={!!err.correctif} value={form.correctif} onChange={e => maj('correctif', e.target.value)} /><Form.Control.Feedback type="invalid">{err.correctif}</Form.Control.Feedback></Col>
        <Col xs={12} className="d-flex gap-2 flex-wrap">
          <Button type="submit" size="sm" className="btn-facette">{edition ? 'Enregistrer les modifications' : 'Ajouter le constat'}</Button>
          {edition && <Button variant="ligne" size="sm" onClick={annuler}>Annuler la modification</Button>}
        </Col>
      </Row>
    </Form>
    <ul className="liste-gest">
      {constats === null ? <li><small role="status">Chargement…</small></li> : constats.length ? constats.map(c => (
        <li key={c.id}>
          <div>
            <b>{c.titre}</b>
            <small><Badge bg={COULEUR[c.niveau] ?? 'secondary'}>{nomNiveau(c.niveau)}</Badge> · {nomStatut(c.statut)}{c.cible && ` · ${c.cible}`}{c.testeur && ` · testeur : ${c.testeur}`}</small>
            {c.description && <small className="d-block" style={{ whiteSpace: 'pre-wrap' }}>{c.description}</small>}
            {c.correctif && <small className="d-block text-brume" style={{ whiteSpace: 'pre-wrap' }}>Correctif : {c.correctif}</small>}
          </div>
          <div className="act"><Button variant="ligne" size="sm" onClick={() => modifier(c)}>Modifier</Button><Button variant="ligne" size="sm" onClick={() => setASupprimer(c)}>Supprimer</Button></div>
        </li>
      )) : <li><small>Aucun constat pour l’instant. Ajoutez le premier avec le formulaire ci-dessus.</small></li>}
    </ul>
    <ConfirmationModal ouvert={!!aSupprimer} titre="Supprimer ce constat ?" libelle="Supprimer" message="Il sera définitivement supprimé de la fiche." onConfirmer={supprimer} onAnnuler={() => setASupprimer(null)} />
  </>;
}

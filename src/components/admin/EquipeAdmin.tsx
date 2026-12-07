'use client';
import { useState } from 'react';
import { Button, Col, Form, Row } from 'react-bootstrap';
import type { Membre } from '@/lib/db';
import { appel } from '@/lib/client';
import { separerNom } from '@/lib/membre';
import { estEncadrant } from '@/lib/data';
import { useToast } from '../ToastProvider';
import ConfirmationModal from './ConfirmationModal';

export default function EquipeAdmin({ equipe, recharger }: { equipe: Membre[]; recharger: () => Promise<void> }) {
  const notifier = useToast();
  const VIDE = { prenom: '', nom: '', role: '', email: '', presentation: '' };
  const [form, setForm] = useState(VIDE);
  const [edition, setEdition] = useState<string | null>(null);
  const [err, setErr] = useState<Record<string, string>>({});
  const [aSupprimer, setASupprimer] = useState<Membre | null>(null);
  const [fichierCsv, setFichierCsv] = useState<File | null>(null);
  const [importEnCours, setImportEnCours] = useState(false);
  const [erreursCsv, setErreursCsv] = useState<string[]>([]);

  const annuler = () => { setEdition(null); setForm(VIDE); setErr({}); };
  const modifier = (m: Membre) => { setEdition(m.id); setErr({}); setForm({ ...separerNom(m.nom, m.prenom), role: m.role, email: m.email ?? '', presentation: m.presentation ?? '' }); document.getElementById('m-nom')?.focus(); };

  const enregistrer = async (e: React.FormEvent) => {
    e.preventDefault();
    const r = edition ? await appel(`/api/admin/equipe/${edition}`, 'PUT', form) : await appel('/api/admin/equipe', 'POST', form);
    if (!r.ok) { setErr(r.data.erreurs ?? {}); if (!r.data.erreurs) notifier(r.data.erreur ?? 'Enregistrement impossible.', 'erreur'); return; }
    notifier(edition ? 'Membre modifié.' : 'Membre ajouté.'); annuler(); await recharger();
  };
  const supprimer = async () => {
    if (!aSupprimer) return;
    const r = await appel(`/api/admin/equipe/${aSupprimer.id}`, 'DELETE'); setASupprimer(null);
    if (r.ok) { notifier('Membre supprimé.'); if (edition === aSupprimer.id) annuler(); await recharger(); } else notifier(r.data.erreur ?? 'Suppression impossible.', 'erreur');
  };
  const importerCsv = async () => {
    if (!fichierCsv) return;
    setImportEnCours(true); setErreursCsv([]);
    try {
      const r = await fetch('/api/admin/equipe/import', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'text/csv; charset=utf-8' }, body: await fichierCsv.text() });
      const data = await r.json().catch(() => ({}));
      if (!r.ok) {
        setErreursCsv(Array.isArray(data.erreurs) ? data.erreurs : []);
        notifier(data.erreur ?? 'Import CSV impossible.', 'erreur');
        return;
      }
      notifier(`Import terminé : ${data.ajoutes} ajouté(s), ${data.actualises ?? 0} fonction(s) mise(s) à jour, ${data.ignores} inchangé(s).`);
      setFichierCsv(null);
      const input = document.getElementById('equipe-csv') as HTMLInputElement | null;
      if (input) input.value = '';
      await recharger();
    } catch {
      notifier('Impossible de joindre le serveur pour importer le CSV.', 'erreur');
    } finally { setImportEnCours(false); }
  };
  // L'encadrant est listé à part : il n'est pas membre du bureau (comme sur le site public).
  const encadrement = equipe.filter(m => estEncadrant(m.role));
  const bureau = equipe.filter(m => !estEncadrant(m.role));
  const ligne = (x: Membre) => (
    <li key={x.id}>
      <div><b>{x.nom.trim() || 'Nom à renseigner'}</b><small>{x.role}{x.email ? ` · ${x.email}` : ''}</small></div>
      <div className="act"><Button variant="ligne" size="sm" onClick={() => modifier(x)}>Modifier</Button><Button variant="ligne" size="sm" onClick={() => setASupprimer(x)}>Supprimer</Button></div>
    </li>
  );
  return (
    <>
      <h2>Équipe</h2>
      <p className="sous">Les membres du bureau et l’encadrant, affichés dans la section « Le bureau du club » du site.</p>
      <Form onSubmit={enregistrer} noValidate style={{ maxWidth: 760 }}>
        <Row className="g-3">
          <Col sm={6}><Form.Label htmlFor="m-prenom">Prénom</Form.Label><Form.Control id="m-prenom" value={form.prenom} maxLength={40} isInvalid={!!err.prenom} onChange={e => setForm(f => ({ ...f, prenom: e.target.value }))} /><Form.Control.Feedback type="invalid">{err.prenom}</Form.Control.Feedback></Col>
          <Col sm={6}><Form.Label htmlFor="m-nom">Nom</Form.Label><Form.Control id="m-nom" value={form.nom} maxLength={80} isInvalid={!!err.nom} onChange={e => setForm(f => ({ ...f, nom: e.target.value }))} /><Form.Control.Feedback type="invalid">{err.nom}</Form.Control.Feedback></Col>
          <Col sm={6}><Form.Label htmlFor="m-role">Fonction</Form.Label><Form.Control id="m-role" value={form.role} maxLength={80} isInvalid={!!err.role} onChange={e => setForm(f => ({ ...f, role: e.target.value }))} /><Form.Control.Feedback type="invalid">{err.role}</Form.Control.Feedback></Col>
          <Col sm={6}><Form.Label htmlFor="m-email">E-mail affiché sur le site (facultatif)</Form.Label><Form.Control id="m-email" type="email" value={form.email} maxLength={120} isInvalid={!!err.email} autoComplete="off" placeholder="prenom.nom@edu.isga.ma" onChange={e => setForm(f => ({ ...f, email: e.target.value }))} /><Form.Control.Feedback type="invalid">{err.email}</Form.Control.Feedback><Form.Text className="text-brume">Public : visible par tous les visiteurs. Laissez vide si le membre ne souhaite pas l’afficher.</Form.Text></Col>
          <Col xs={12}><Form.Label htmlFor="m-pres">Présentation courte (facultatif)</Form.Label><Form.Control id="m-pres" as="textarea" rows={3} value={form.presentation} maxLength={300} isInvalid={!!err.presentation} onChange={e => setForm(f => ({ ...f, presentation: e.target.value }))} /><Form.Control.Feedback type="invalid">{err.presentation}</Form.Control.Feedback><Form.Text className="text-brume">{form.presentation.length}/300. Ne mettez jamais de mot de passe ni de numéro personnel.</Form.Text></Col>
          <Col xs={12} className="d-flex gap-2 flex-wrap">
            <Button type="submit" size="sm" className="btn-facette">{edition ? 'Enregistrer les modifications' : 'Ajouter le membre'}</Button>
            {edition && <Button variant="ligne" size="sm" onClick={annuler}>Annuler la modification</Button>}
          </Col>
        </Row>
      </Form>
      <div className="bloc mt-4" style={{ maxWidth: 760 }}>
        <h3>Importer des membres depuis un CSV</h3>
        <p className="text-brume">Colonnes requises : <code>nom</code> et <code>role</code> (ou <code>fonction</code>). Jusqu’à 500 membres par fichier ; les doublons déjà présents sont ignorés.</p>
        <div className="d-flex align-items-end gap-3 flex-wrap">
          <Form.Group className="flex-grow-1">
            <Form.Label htmlFor="equipe-csv">Fichier CSV</Form.Label>
            <Form.Control id="equipe-csv" type="file" accept=".csv,text/csv" onChange={e => { setFichierCsv((e.target as HTMLInputElement).files?.[0] ?? null); setErreursCsv([]); }} />
          </Form.Group>
          <a className="btn btn-ligne btn-sm" href="/modele-bureau-cygnos.csv" download>Télécharger le modèle rempli</a>
          <Button type="button" size="sm" className="btn-facette" disabled={!fichierCsv || importEnCours} onClick={importerCsv}>{importEnCours ? 'Import en cours…' : 'Importer le CSV'}</Button>
        </div>
        {erreursCsv.length > 0 && <ul className="text-danger mt-3 mb-0" role="alert">{erreursCsv.map((e, i) => <li key={i}>{e}</li>)}</ul>}
      </div>
      <h3 className="mt-4">Bureau du club</h3>
      <ul className="liste-gest mt-2">
        {bureau.length ? bureau.map(ligne) : <li><small>Aucun membre. Ajoutez le premier avec le formulaire ci-dessus.</small></li>}
      </ul>
      {encadrement.length > 0 && <>
        <h3 className="mt-4">Encadrement</h3>
        <ul className="liste-gest mt-2">{encadrement.map(ligne)}</ul>
      </>}
      <ConfirmationModal ouvert={!!aSupprimer} titre="Supprimer ce membre ?" libelle="Supprimer" message="Il disparaîtra du site public. Si cette personne a un compte d’administration, ce compte est supprimé aussi."
        onConfirmer={supprimer} onAnnuler={() => setASupprimer(null)} />
    </>
  );
}

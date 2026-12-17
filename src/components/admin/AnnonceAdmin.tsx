'use client';
import { useEffect, useState } from 'react';
import { Button, Form } from 'react-bootstrap';
import { appel } from '@/lib/client';
import type { Annonce } from '@/lib/db';
import { useToast } from '../ToastProvider';

const EXEMPLES = ['Inscriptions ouvertes : rejoignez CYGNOS !', 'Prochain atelier : inscrivez-vous dans la section Événements.', 'Le CTF du club arrive bientôt. Préparez votre équipe !'];

/** Bandeau affiché tout en haut de l'accueil. Le visiteur peut le fermer ; un nouveau texte le fait réapparaître. */
export default function AnnonceAdmin() {
  const notifier = useToast();
  const [f, setF] = useState({ actif: false, texte: '', lien: '' });
  const [err, setErr] = useState<Record<string, string>>({});
  const [pret, setPret] = useState(false);
  useEffect(() => {
    void appel<{ annonce: Annonce }>('/api/admin/annonce').then(r => {
      if (r.ok) { setF({ actif: r.data.annonce.actif, texte: r.data.annonce.texte, lien: r.data.annonce.lien }); setPret(true); }
      else notifier(r.status === 401 || r.status === 403 ? 'Session expirée : reconnectez-vous.' : (r.data.erreur ?? 'Chargement impossible.'), 'erreur');
    });
  }, [notifier]);
  const enregistrer = async (e: React.FormEvent) => {
    e.preventDefault();
    const r = await appel('/api/admin/annonce', 'PUT', f);
    if (!r.ok) { setErr(r.data.erreurs ?? {}); if (!r.data.erreurs) notifier(r.data.erreur ?? 'Enregistrement impossible.', 'erreur'); return; }
    setErr({}); notifier(f.actif ? 'Bandeau publié sur l’accueil.' : 'Bandeau enregistré (il n’est pas affiché).');
  };
  if (!pret) return <p className="text-brume" role="status">Chargement…</p>;
  return <>
    <h2>Bandeau d’annonce</h2>
    <p className="sous">Une ligne affichée tout en haut de l’accueil, par exemple « Inscriptions ouvertes ». Les visiteurs peuvent la fermer.</p>
    <Form onSubmit={enregistrer} noValidate style={{ maxWidth: 680 }}>
      <Form.Check id="an-actif" type="switch" label="Afficher le bandeau sur le site" checked={f.actif} onChange={e => setF(x => ({ ...x, actif: e.target.checked }))} className="mb-3" />
      <Form.Label htmlFor="an-texte">Texte</Form.Label>
      <Form.Control id="an-texte" value={f.texte} maxLength={160} isInvalid={!!err.texte} onChange={e => setF(x => ({ ...x, texte: e.target.value }))} />
      <Form.Control.Feedback type="invalid">{err.texte}</Form.Control.Feedback>
      <span className="compteur">{f.texte.length} / 160 caractères</span>
      <div className="d-flex gap-2 flex-wrap my-2">{EXEMPLES.map(t => <button key={t} type="button" className="tag" onClick={() => setF(x => ({ ...x, texte: t }))}>{t}</button>)}</div>
      <Form.Label htmlFor="an-lien" className="mt-2">Lien (facultatif)</Form.Label>
      <Form.Control id="an-lien" value={f.lien} maxLength={300} placeholder="#rejoindre ou https://…" isInvalid={!!err.lien} onChange={e => setF(x => ({ ...x, lien: e.target.value }))} />
      <Form.Control.Feedback type="invalid">{err.lien}</Form.Control.Feedback>
      <div className="mt-3"><Button type="submit" size="sm" className="btn-facette">Enregistrer</Button></div>
    </Form>
    {f.texte && <div className="bloc mt-4" style={{ maxWidth: 680 }}><h3>Aperçu</h3><div className="bandeau-annonce bandeau-apercu" role="note"><span>{f.texte}</span></div></div>}
  </>;
}

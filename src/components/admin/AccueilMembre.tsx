'use client';
import { useState } from 'react';
import { Button, Col, Form, Row } from 'react-bootstrap';
import { DOMAINES, NIVEAUX } from '@/lib/data';
import { appel } from '@/lib/client';
import { lienGmail } from '@/lib/gmail';
import { useToast } from '../ToastProvider';

/** « Accueillir un nouveau membre » : les candidatures arrivent par fichier TXT, le bureau saisit ici le nom et l'e-mail lus dans le fichier.
 *  Le site compose le message (prochain événement, ressources adaptées au niveau, WhatsApp) ; on le copie, on l'ouvre dans Gmail, ou on l'envoie depuis le site si l'e-mail est configuré. */
export default function AccueilMembre() {
  const notifier = useToast();
  const [ouvert, setOuvert] = useState(false);
  const [nom, setNom] = useState('');
  const [email, setEmail] = useState('');
  const [niveau, setNiveau] = useState('debutant');
  const [domaine, setDomaine] = useState('');
  const [message, setMessage] = useState<{ sujet: string; texte: string; courriel: boolean } | null>(null);
  const [occupe, setOccupe] = useState(false);

  const corps = (action: 'apercu' | 'envoyer') => ({ action, nom, email: email || undefined, niveau, domaine: domaine || undefined });
  const preparer = async (e: React.FormEvent) => {
    e.preventDefault();
    setOccupe(true);
    const r = await appel('/api/admin/bienvenue', 'POST', corps('apercu'));
    setOccupe(false);
    if (r.ok) setMessage(r.data as { sujet: string; texte: string; courriel: boolean });
    else notifier(r.data.erreur ?? 'Préparation impossible.', 'erreur');
  };
  const copier = async () => {
    if (!message) return;
    try { await navigator.clipboard.writeText(message.texte); notifier('Message copié.'); }
    catch { notifier('Copie impossible : sélectionnez le texte à la main.', 'erreur'); }
  };
  const envoyer = async () => {
    setOccupe(true);
    const r = await appel('/api/admin/bienvenue', 'POST', corps('envoyer'));
    setOccupe(false);
    if (r.ok) notifier(`Message de bienvenue envoyé à ${email}.`);
    else notifier(r.data.erreur ?? 'Envoi impossible.', 'erreur');
  };

  return (
    <div className="bloc h-auto mb-4">
      <h3>Accueillir un nouveau membre</h3>
      {!ouvert ? (
        <>
          <p className="text-brume">Après avoir accepté une candidature (fichier TXT), préparez le message de bienvenue : WhatsApp, prochain atelier et premières ressources adaptées à son niveau.</p>
          <Button size="sm" className="btn-facette" onClick={() => setOuvert(true)} aria-expanded="false">Préparer un message de bienvenue</Button>
        </>
      ) : (
        <>
          <Form onSubmit={preparer} noValidate>
            <Row className="g-3 mb-3">
              <Col md={6}><Form.Label htmlFor="am-nom">Nom (lu dans le fichier TXT)</Form.Label><Form.Control id="am-nom" required maxLength={80} autoComplete="off" value={nom} onChange={e => { setNom(e.target.value); setMessage(null); }} /></Col>
              <Col md={6}><Form.Label htmlFor="am-email">E-mail (pour l’envoi ou Gmail)</Form.Label><Form.Control id="am-email" type="email" maxLength={120} autoComplete="off" value={email} onChange={e => setEmail(e.target.value)} /></Col>
              <Col md={6}><Form.Label htmlFor="am-niveau">Niveau</Form.Label>
                <Form.Select id="am-niveau" value={niveau} onChange={e => { setNiveau(e.target.value); setMessage(null); }}>{NIVEAUX.map(n => <option key={n.id} value={n.id}>{n.court}</option>)}</Form.Select></Col>
              <Col md={6}><Form.Label htmlFor="am-domaine">Domaine préféré (facultatif)</Form.Label>
                <Form.Select id="am-domaine" value={domaine} onChange={e => { setDomaine(e.target.value); setMessage(null); }}><option value="">Aucun en particulier</option>{DOMAINES.map(d => <option key={d.id} value={d.id}>{d.court}</option>)}</Form.Select></Col>
            </Row>
            <Button type="submit" size="sm" className="btn-facette me-2" disabled={occupe || nom.trim().length < 2}>{occupe && !message ? 'Préparation…' : 'Voir le message'}</Button>
            <Button type="button" variant="ligne" size="sm" onClick={() => { setOuvert(false); setMessage(null); }}>Fermer</Button>
          </Form>
          {message && (
            <div className="mt-4">
              <Form.Label htmlFor="am-texte">Message ({message.sujet})</Form.Label>
              <Form.Control id="am-texte" as="textarea" readOnly rows={16} value={message.texte} />
              <div className="d-flex gap-2 flex-wrap mt-3">
                <Button size="sm" className="btn-facette" onClick={() => void copier()}>Copier le message</Button>
                {email && <a className="btn btn-ligne btn-sm" href={lienGmail(email, message.sujet, message.texte)} target="_blank" rel="noopener noreferrer">Ouvrir dans Gmail</a>}
                {message.courriel && email && <Button variant="ligne" size="sm" disabled={occupe} onClick={() => void envoyer()}>{occupe ? 'Envoi…' : 'Envoyer depuis le site'}</Button>}
              </div>
              {!message.courriel && <small className="text-brume d-block mt-2">L’envoi depuis le site n’est pas configuré : copiez le message ou ouvrez-le dans Gmail.</small>}
            </div>
          )}
        </>
      )}
    </div>
  );
}

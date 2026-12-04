'use client';
import { useState } from 'react';
import { Button, Col, Container, Form, Row } from 'react-bootstrap';
import { contactSchema, erreursParChamp, type Erreurs } from '@/lib/validation';
import { useToast } from './ToastProvider';

type Valeurs = { nom: string; email: string; sujet: string; message: string; consent: boolean; site: string };
const VIDE: Valeurs = { nom: '', email: '', sujet: '', message: '', consent: false, site: '' };
const ORDRE = ['nom', 'email', 'sujet', 'message', 'consent'] as const;

export default function Contact() {
  const notifier = useToast();
  const [v, setV] = useState<Valeurs>(VIDE);
  const [err, setErr] = useState<Erreurs>({});
  const [envoi, setEnvoi] = useState(false);
  const [succes, setSucces] = useState(false);

  const valider = (valeurs: Valeurs): Erreurs => { const r = contactSchema.safeParse(valeurs); return r.success ? {} : erreursParChamp(r.error); };
  const verifier = (champ: string, valeurs: Valeurs) => {
    const m = valider(valeurs)[champ];
    setErr(e => { const n = { ...e }; if (m) n[champ] = m; else delete n[champ]; return n; });
  };
  const changer = <K extends keyof Valeurs>(champ: K, valeur: Valeurs[K]) => { const n = { ...v, [champ]: valeur }; setV(n); if (err[champ]) verifier(champ, n); };

  const envoyer = async (e: React.FormEvent) => {
    e.preventDefault();
    const erreurs = valider(v);
    if (Object.keys(erreurs).length) {
      setErr(erreurs);
      const premier = ORDRE.find(k => erreurs[k]);
      if (premier) document.getElementById(`c-${premier}`)?.focus();
      return notifier('Le formulaire contient des erreurs. Corrigez les champs signalés.', 'erreur');
    }
    setEnvoi(true);
    try {
      const r = await fetch('/api/contact', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(v) });
      const data = await r.json().catch(() => ({}));
      if (r.ok) { setV(VIDE); setErr({}); setSucces(true); notifier('Votre message a bien été envoyé.'); }
      else if (data.erreurs) { setErr(data.erreurs); notifier(data.erreur ?? 'Le formulaire contient des erreurs.', 'erreur'); }
      else notifier(data.erreur ?? 'Une erreur est survenue. Réessayez dans un instant.', 'erreur');
    } catch { notifier('Impossible de joindre le serveur. Vérifiez votre connexion et réessayez.', 'erreur'); }
    finally { setEnvoi(false); }
  };

  const champ = (id: 'nom' | 'email' | 'sujet', etiquette: string, props: React.ComponentProps<typeof Form.Control> = {}) => (
    <Form.Group controlId={`c-${id}`}>
      <Form.Label>{etiquette}</Form.Label>
      <Form.Control value={v[id]} onChange={e => changer(id, e.target.value)} onBlur={() => verifier(id, v)} isInvalid={!!err[id]} aria-invalid={!!err[id]} aria-describedby={`ce-${id}`} {...props} />
      <Form.Control.Feedback type="invalid" id={`ce-${id}`}>{err[id]}</Form.Control.Feedback>
    </Form.Group>
  );

  return (
    <section className="sec fond" id="contact" data-section="contact" aria-labelledby="t-contact">
      <Container>
        <Row className="gx-lg-5 gy-5">
          <Col lg={4}>
            <h2 className="h2" id="t-contact">Une question&nbsp;?</h2>
            <p className="chapo">Écrivez-nous : activités du club, partenariats, intervention lors d’un événement. Le bureau répond par e-mail.</p>
          </Col>
          <Col lg={8}>
            <div className="formulaire">
              {succes ? (
                <div className="succes" role="status" tabIndex={-1} ref={el => el?.focus()}>
                  <div className="coche" aria-hidden="true"><svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg></div>
                  <h3>Votre message a bien été envoyé.</h3>
                  <p>Merci de nous avoir écrit. Le bureau du club vous répondra par e-mail.</p>
                  <Button variant="ligne" size="sm" onClick={() => setSucces(false)}>Envoyer un autre message</Button>
                </div>
              ) : (
                <Form noValidate onSubmit={envoyer} aria-labelledby="t-contact">
                  <Row className="g-3">
                    <Col md={6}>{champ('nom', 'Votre nom', { type: 'text', autoComplete: 'name', maxLength: 80 })}</Col>
                    <Col md={6}>{champ('email', 'Adresse e-mail', { type: 'email', autoComplete: 'email', inputMode: 'email', maxLength: 120 })}</Col>
                    <Col xs={12}>{champ('sujet', 'Sujet', { type: 'text', maxLength: 120 })}</Col>
                    <Col xs={12}>
                      <Form.Group controlId="c-message">
                        <Form.Label>Votre message</Form.Label>
                        <Form.Control as="textarea" value={v.message} maxLength={2000} onChange={e => changer('message', e.target.value)} onBlur={() => verifier('message', v)} isInvalid={!!err.message} aria-invalid={!!err.message} aria-describedby="ce-message" />
                        <Form.Control.Feedback type="invalid" id="ce-message">{err.message}</Form.Control.Feedback>
                      </Form.Group>
                      <span className="compteur" aria-live="off">{v.message.length} / 2000 caractères</span>
                    </Col>
                    <Col xs={12} className="consent">
                      <label className={`case${err.consent ? ' invalide' : ''}`}>
                        <input type="checkbox" id="c-consent" checked={v.consent} onChange={e => changer('consent', e.target.checked)} aria-describedby="ce-consent" />
                        <span>J’accepte que le club CYGNOS utilise ces informations pour me répondre.</span>
                      </label>
                      {err.consent && <div className="erreur-champ" id="ce-consent" role="alert">{err.consent}</div>}
                    </Col>
                    <div className="piege" aria-hidden="true"><label htmlFor="c-site">Ne pas remplir ce champ</label><input id="c-site" type="text" tabIndex={-1} autoComplete="off" value={v.site} onChange={e => setV({ ...v, site: e.target.value })} /></div>
                    <Col xs={12} className="d-flex flex-wrap align-items-center gap-3 mt-4">
                      <Button type="submit" className="btn-facette" disabled={envoi}>{envoi ? 'Envoi en cours…' : 'Envoyer le message'}</Button>
                      <small className="text-brume" style={{ maxWidth: '26em' }}>Votre message est chiffré avant d’être enregistré.</small>
                    </Col>
                  </Row>
                </Form>
              )}
            </div>
          </Col>
        </Row>
      </Container>
    </section>
  );
}

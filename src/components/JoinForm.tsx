'use client';
import { useEffect, useRef, useState } from 'react';
import { Button, Col, Container, Form, Row } from 'react-bootstrap';
import { ANNEES, CAMPUS, DOMAINES, NIVEAUX } from '@/lib/data';
import type { QuestionFaq } from '@/lib/db';
import { QUESTION_CLUB_DEFAUT } from '@/lib/faq';
import { candidatureSchema, erreursParChamp, type Erreurs } from '@/lib/validation';
import { useToast } from './ToastProvider';

type Valeurs = { nom: string; email: string; telephone: string; campus: string; filiere: string; annee: string; niveau: string; motivation: string; question: string; reponses: Record<string, string>; newsletter: boolean; domaines: string[]; consent: boolean; site: string };
const VIDE: Valeurs = { nom: '', email: '', telephone: '', campus: '', filiere: '', annee: '', niveau: '', motivation: '', question: '', reponses: {}, newsletter: false, domaines: [], consent: false, site: '' };
const ORDRE = ['nom', 'email', 'telephone', 'campus', 'filiere', 'annee', 'niveau', 'motivation', 'domaines', 'question', 'consent'] as const;
const IDS: Record<string, string> = { nom: 'f-nom', email: 'f-email', telephone: 'f-tel', campus: 'f-campus', filiere: 'f-filiere', annee: 'f-annee', niveau: 'f-niveau', motivation: 'f-motivation', domaines: 'f-domaines', question: 'f-question', consent: 'f-consent' };

/** Petit robot : dès que le visiteur écrit sa question, il répond que le bureau le recontactera et propose d'envoyer la candidature.
 *  Le bouton déclenche l'envoi normal du formulaire : mêmes vérifications, y compris le consentement, qui reste à cocher par le visiteur. */
function RobotBureau({ actif, occupe, onEnvoyer }: { actif: boolean; occupe: boolean; onEnvoyer: () => void }) {
  const [pret, setPret] = useState(false);
  useEffect(() => {
    if (!actif) { setPret(false); return; }
    const t = setTimeout(() => setPret(true), 900);
    return () => clearTimeout(t);
  }, [actif]);
  if (!actif) return null;
  return (
    <div className="robot-bureau" role="status" aria-live="polite">
      <span className="robot-nom">Robot CYGNOS</span>
      <p className="robot-bulle">
        {pret
          ? 'Merci d’envoyer la candidature : le bureau vous répondra par e-mail.'
          : <span className="robot-points" aria-label="Le robot écrit"><i /><i /><i /></span>}
      </p>
      {pret && <Button type="button" size="sm" className="btn-facette robot-envoyer" disabled={occupe} onClick={onEnvoyer}>{occupe ? 'Envoi en cours…' : 'Envoyer ma candidature'}</Button>}
    </div>
  );
}

export default function Candidature({ questions }: { questions: QuestionFaq[] }) {
  // La question « Pourquoi voulez-vous rejoindre » existe déjà dans le formulaire (motivation) : on ne la pose pas deux fois.
  const questionsClub = questions.filter(q => q.question !== QUESTION_CLUB_DEFAUT);
  const notifier = useToast();
  const [v, setV] = useState<Valeurs>(VIDE);
  const [err, setErr] = useState<Erreurs>({});
  const [envoi, setEnvoi] = useState(false);
  const [succes, setSucces] = useState(false);
  const formulaire = useRef<HTMLFormElement>(null);

  const valider = (valeurs: Valeurs): Erreurs => { const r = candidatureSchema.safeParse(valeurs); return r.success ? {} : erreursParChamp(r.error); };
  // Revalide un seul champ (au départ du champ, ou à chaque frappe si une erreur est déjà affichée).
  const verifier = (champ: string, valeurs: Valeurs) => {
    const m = valider(valeurs)[champ];
    setErr(e => { const n = { ...e }; if (m) n[champ] = m; else delete n[champ]; return n; });
  };
  const changer = <K extends keyof Valeurs>(champ: K, valeur: Valeurs[K]) => {
    const n = { ...v, [champ]: valeur }; setV(n);
    if (err[champ]) verifier(champ, n);
  };
  const basculerDomaine = (id: string) => changer('domaines', v.domaines.includes(id) ? v.domaines.filter(d => d !== id) : [...v.domaines, id]);

  const envoyer = async (e: React.FormEvent) => {
    e.preventDefault();
    const erreurs = valider(v);
    if (Object.keys(erreurs).length) {
      setErr(erreurs);
      const premier = ORDRE.find(k => erreurs[k]);
      const el = premier && (premier === 'domaines' ? document.querySelector<HTMLElement>('#f-domaines input') : document.getElementById(IDS[premier]));
      el?.focus();
      return notifier('Le formulaire contient des erreurs. Corrigez les champs signalés.', 'erreur');
    }
    setEnvoi(true);
    try {
      const r = await fetch('/api/candidatures', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(v) });
      const data = await r.json().catch(() => ({}));
      if (r.ok) { setV(VIDE); setErr({}); setSucces(true); notifier('Votre candidature a bien été enregistrée.'); }
      else if (data.erreurs) { setErr(data.erreurs); notifier(data.erreur ?? 'Le formulaire contient des erreurs.', r.status === 409 ? 'alerte' : 'erreur'); }
      else notifier(data.erreur ?? 'Une erreur est survenue. Réessayez dans un instant.', 'erreur');
    } catch { notifier('Impossible de joindre le serveur. Vérifiez votre connexion et réessayez.', 'erreur'); }
    finally { setEnvoi(false); }
  };

  const champ = (id: keyof Valeurs, etiquette: string, props: React.ComponentProps<typeof Form.Control> = {}) => (
    <Form.Group controlId={IDS[id]}>
      <Form.Label>{etiquette}</Form.Label>
      <Form.Control value={v[id] as string} onChange={e => changer(id, e.target.value as never)} onBlur={() => verifier(id, v)}
        isInvalid={!!err[id]} aria-invalid={!!err[id]} aria-describedby={`e-${id}`} {...props} />
      <Form.Control.Feedback type="invalid" id={`e-${id}`}>{err[id]}</Form.Control.Feedback>
    </Form.Group>
  );
  const liste = (id: 'campus' | 'annee' | 'niveau', etiquette: string, vide: string, options: { valeur: string; label: string }[]) => (
    <Form.Group controlId={IDS[id]}>
      <Form.Label>{etiquette}</Form.Label>
      <Form.Select value={v[id]} onChange={e => changer(id, e.target.value)} onBlur={() => verifier(id, v)} isInvalid={!!err[id]} aria-invalid={!!err[id]} aria-describedby={`e-${id}`}>
        <option value="">{vide}</option>
        {options.map(o => <option key={o.valeur} value={o.valeur}>{o.label}</option>)}
      </Form.Select>
      <Form.Control.Feedback type="invalid" id={`e-${id}`}>{err[id]}</Form.Control.Feedback>
    </Form.Group>
  );

  return (
    <section className="sec" id="rejoindre" data-section="rejoindre" aria-labelledby="t-rejoindre">
      <Container>
        <Row className="gx-lg-5 gy-5 rejoindre-grille">
          <Col lg={4}>
            <div className="colonne-fixe">
              <h2 className="h2" id="t-rejoindre">Candidature et questions : un seul formulaire</h2>
              <p className="chapo">Envoyez votre candidature et, si vous le souhaitez, vos questions au bureau. Aucun prérequis : il suffit d’être étudiant à l’ISGA et d’avoir envie d’apprendre.</p>
              <ol className="etapes">
                <li><a href="#f-nom"><b>Envoyez votre candidature</b><span>Ajoutez votre question si vous en avez une.</span></a></li>
                <li><a href="#equipe"><b>Le bureau l’examine</b><span>Nous revenons vers vous par e-mail.</span></a></li>
                <li><a href="#evenements"><b>Vous rejoignez le club</b><span>Accès aux ateliers, au Cyber Lab et à la Cyber Arena.</span></a></li>
              </ol>
            </div>
          </Col>
          <Col lg={8}>
            <div className="formulaire">
              {succes ? (
                <div className="succes" role="status" tabIndex={-1} ref={el => el?.focus()}>
                  <div className="coche" aria-hidden="true"><svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg></div>
                  <h3>Votre candidature a bien été enregistrée.</h3>
                  <p>Merci de votre intérêt pour CYGNOS. Le bureau du club examine votre dossier, répond à votre question s’il y en a une, et vous contactera par e-mail.</p>
                  <Button variant="ligne" size="sm" onClick={() => setSucces(false)}>Envoyer une autre candidature</Button>
                </div>
              ) : (
                <Form ref={formulaire} noValidate onSubmit={envoyer} aria-labelledby="t-rejoindre">
                  <Row className="g-3">
                    <Col md={6}>{champ('nom', 'Nom complet', { type: 'text', autoComplete: 'name', maxLength: 80 })}</Col>
                    <Col md={6}>{champ('email', 'Adresse e-mail', { type: 'email', autoComplete: 'email', inputMode: 'email', maxLength: 120 })}</Col>
                    <Col md={6}>{champ('telephone', 'Numéro de téléphone', { type: 'tel', autoComplete: 'tel', inputMode: 'tel', maxLength: 24 })}</Col>
                    <Col md={6}>{liste('campus', 'Campus', 'Sélectionnez votre campus', CAMPUS.map(c => ({ valeur: c, label: c })))}</Col>
                    <Col md={6}>{champ('filiere', 'Filière d’études', { type: 'text', maxLength: 80 })}</Col>
                    <Col md={6}>{liste('annee', 'Année d’études', 'Sélectionnez votre année', ANNEES.map(a => ({ valeur: a, label: a })))}</Col>
                    <Col xs={12}>{liste('niveau', 'Niveau en cybersécurité', 'Sélectionnez votre niveau', NIVEAUX.map(n => ({ valeur: n.id, label: n.label })))}</Col>
                    <Col xs={12}>
                      {champ('motivation', 'Pourquoi souhaitez-vous rejoindre CYGNOS ?', { as: 'textarea', maxLength: 1000 })}
                      <span className="compteur" aria-live="off">{v.motivation.length} / 1000 caractères</span>
                    </Col>
                    <Col xs={12}>
                      <fieldset aria-describedby="e-domaines">
                        <legend className="form-label fs-6 mb-2" style={{ fontWeight: 500 }}>Quels domaines de la cybersécurité vous intéressent&nbsp;?</legend>
                        <div className="cases" id="f-domaines">
                          {DOMAINES.map(d => (
                            <label className={`case${err.domaines ? ' invalide' : ''}`} key={d.id}>
                              <input type="checkbox" checked={v.domaines.includes(d.id)} onChange={() => basculerDomaine(d.id)} /><span>{d.court}</span>
                            </label>
                          ))}
                        </div>
                        {err.domaines && <div className="erreur-champ" id="e-domaines" role="alert">{err.domaines}</div>}
                      </fieldset>
                    </Col>
                    {questionsClub.length > 0 && (
                      <Col xs={12}>
                        <fieldset className="questions-club">
                          <legend className="form-label fs-6 mb-1" style={{ fontWeight: 500 }}>Questions du club (facultatif)</legend>
                          <p className="text-brume mb-3"><small>Répondez à celles qui vous parlent, avec vos mots : le bureau lira vos réponses avec votre candidature.</small></p>
                          <div className="d-grid gap-3">
                            {questionsClub.map(q => (
                              <Form.Group controlId={`rep-${q.id}`} key={q.id}>
                                <Form.Label>{q.question}</Form.Label>
                                <Form.Control as="textarea" rows={2} maxLength={500} value={v.reponses[q.id] ?? ''}
                                  onChange={e => changer('reponses', { ...v.reponses, [q.id]: e.target.value })} />
                              </Form.Group>
                            ))}
                          </div>
                        </fieldset>
                      </Col>
                    )}
                    <Col xs={12}>
                      {champ('question', 'Une question pour le bureau ? (facultatif)', { as: 'textarea', rows: 3, maxLength: 1000, placeholder: 'Écrivez-la ici : le bureau vous répondra par e-mail.' })}
                      <RobotBureau actif={v.question.trim().length >= 3} occupe={envoi} onEnvoyer={() => formulaire.current?.requestSubmit()} />
                    </Col>
                    <Col xs={12}>
                      <label className="case">
                        <input type="checkbox" id="f-newsletter" checked={v.newsletter} onChange={e => changer('newsletter', e.target.checked)} />
                        <span>Je souhaite aussi recevoir par e-mail les nouvelles du club : prochaines activités et actualités (facultatif, désinscription à tout moment).</span>
                      </label>
                    </Col>
                    <Col xs={12} className="consent">
                      <label className={`case${err.consent ? ' invalide' : ''}`}>
                        <input type="checkbox" id="f-consent" checked={v.consent} onChange={e => changer('consent', e.target.checked)} aria-describedby="e-consent" />
                        <span>J’accepte que le club CYGNOS utilise ces informations pour traiter ma candidature et me contacter.</span>
                      </label>
                      {err.consent && <div className="erreur-champ" id="e-consent" role="alert">{err.consent}</div>}
                    </Col>
                    <div className="piege" aria-hidden="true"><label htmlFor="f-site">Ne pas remplir ce champ</label><input id="f-site" type="text" tabIndex={-1} autoComplete="off" value={v.site} onChange={e => setV({ ...v, site: e.target.value })} /></div>
                    <Col xs={12} className="d-flex flex-wrap align-items-center gap-3 mt-4">
                      <Button type="submit" className="btn-facette" disabled={envoi}>{envoi ? 'Envoi en cours…' : 'Envoyer ma candidature'}</Button>
                      <small className="text-brume" style={{ maxWidth: '26em' }}>Vos données ne sont utilisées que pour la gestion des adhésions au club.</small>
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

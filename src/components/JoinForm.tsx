'use client';
import { useState } from 'react';
import { Button, Col, Container, Form, Row } from 'react-bootstrap';
import { ANNEES, CAMPUS, DOMAINES, NIVEAUX } from '@/lib/data';
import type { QuestionFaq } from '@/lib/db';
import { QUESTION_CLUB_DEFAUT } from '@/lib/faq';
import { candidatureSchema, erreursParChamp, type Erreurs } from '@/lib/validation';
import { appel } from '@/lib/client';
import { useToast } from './ToastProvider';

type Valeurs = { nom: string; email: string; telephone: string; campus: string; filiere: string; annee: string; niveau: string; motivation: string; question: string; reponses: Record<string, string>; newsletter: boolean; domaines: string[]; consent: boolean; site: string };
const VIDE: Valeurs = { nom: '', email: '', telephone: '', campus: '', filiere: '', annee: '', niveau: '', motivation: '', question: '', reponses: {}, newsletter: false, domaines: [], consent: false, site: '' };
const ORDRE = ['nom', 'email', 'telephone', 'campus', 'filiere', 'annee', 'niveau', 'motivation', 'domaines', 'question', 'consent'] as const;
const IDS: Record<string, string> = { nom: 'f-nom', email: 'f-email', telephone: 'f-tel', campus: 'f-campus', filiere: 'f-filiere', annee: 'f-annee', niveau: 'f-niveau', motivation: 'f-motivation', domaines: 'f-domaines', question: 'f-question', consent: 'f-consent' };

export default function Candidature({ questions }: { questions: QuestionFaq[] }) {
  // La question « Pourquoi voulez-vous rejoindre » existe déjà dans le formulaire (motivation) : on ne la pose pas deux fois.
  const questionsClub = questions.filter(q => q.question !== QUESTION_CLUB_DEFAUT);
  const notifier = useToast();
  const [v, setV] = useState<Valeurs>(VIDE);
  const [err, setErr] = useState<Erreurs>({});
  const [envoi, setEnvoi] = useState(false);
  const [envoye, setEnvoye] = useState(false);
  const [erreurEnvoi, setErreurEnvoi] = useState('');
  // Reçu .txt : construit dans le navigateur à partir de ce que la personne vient d'écrire, jamais stocké ailleurs.
  const [recu, setRecu] = useState('');

  const construireRecu = (c: Valeurs): string => {
    const maintenant = new Date();
    const date = maintenant.toLocaleDateString('fr-FR') + ' à ' + maintenant.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
    const niveau = NIVEAUX.find(n => n.id === c.niveau)?.label ?? c.niveau;
    const domaines = c.domaines.map(id => DOMAINES.find(d => d.id === id)?.court ?? id).join(', ');
    const lignes = [
      'CYGNOS – Reçu de candidature', '='.repeat(40), 'Envoyée le : ' + date, '',
      'Nom : ' + c.nom, 'E-mail : ' + c.email, 'Téléphone : ' + c.telephone, 'Campus : ' + c.campus,
      'Filière : ' + c.filiere + ' – ' + c.annee, 'Niveau : ' + niveau, 'Domaines : ' + domaines, '',
      'Motivation :', c.motivation
    ];
    if (c.question.trim()) lignes.push('', 'Question pour le bureau :', c.question.trim());
    const reponses = questionsClub.filter(q => (c.reponses[q.id] ?? '').trim());
    if (reponses.length) { lignes.push('', 'Réponses aux questions du club :'); reponses.forEach(q => lignes.push('- ' + q.question, '  ' + c.reponses[q.id].trim())); }
    lignes.push('', '-'.repeat(40), 'Le bureau du club examine votre dossier et vous répondra par e-mail.', 'Conservez ce reçu : il prouve l’envoi de votre candidature.');
    return lignes.join('\r\n') + '\r\n';
  };
  const telecharger = (texte: string) => {
    const url = URL.createObjectURL(new Blob(['\uFEFF' + texte], { type: 'text/plain;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url; a.download = 'recu-candidature-cygnos.txt';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  const telechargerRecu = () => telecharger(recu);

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
    if (envoi) return;
    setErreurEnvoi('');
    const erreurs = valider(v);
    if (Object.keys(erreurs).length) {
      setErr(erreurs);
      setEnvoye(false);
      const premier = ORDRE.find(k => erreurs[k]);
      const el = premier && (premier === 'domaines' ? document.querySelector<HTMLElement>('#f-domaines input') : document.getElementById(IDS[premier]));
      el?.focus();
      return notifier('Le formulaire contient des erreurs. Corrigez les champs signalés.', 'erreur');
    }
    if (v.site) return; // champ piège rempli : ce n'est pas une personne
    setEnvoi(true);
    const r = await appel<{ ok?: boolean }>('/api/candidatures', 'POST', {
      nom: v.nom, email: v.email, telephone: v.telephone, campus: v.campus, filiere: v.filiere, annee: v.annee,
      niveau: v.niveau, motivation: v.motivation, domaines: v.domaines, question: v.question, reponses: v.reponses,
      newsletter: v.newsletter, consent: v.consent, site: v.site
    });
    setEnvoi(false);
    if (r.ok) {
      const texteRecu = construireRecu(v);
      setRecu(texteRecu);
      telecharger(texteRecu); // le reçu se télécharge tout seul ; le bouton du message de succès permet de le reprendre
      setV(VIDE); setErr({}); setEnvoye(true);
      notifier('VOTRE CANDIDATURE A BIEN ÉTÉ ENREGISTRÉE.');
      return;
    }
    if (r.data.erreurs) setErr(r.data.erreurs);
    const message = r.data.erreur ?? 'L’envoi de votre candidature a échoué. Vérifiez votre connexion et réessayez.';
    setErreurEnvoi(message);
    notifier(message, 'erreur');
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
              <h2 className="h2" id="t-rejoindre">PRÊT À REJOINDRE LA COMMUNAUTÉ CYGNOS ?</h2>
              <p className="chapo">Remplissez votre candidature et, si vous le souhaitez, vos questions : elle est enregistrée sur le site et transmise au bureau du club. Aucun prérequis : il suffit d’être étudiant à l’ISGA et d’avoir envie d’apprendre.</p>
              <ol className="etapes">
                <li><a href="#f-nom"><b>Envoyez votre candidature</b><span>Ajoutez votre question si vous en avez une.</span></a></li>
                <li><a href="#equipe"><b>Le bureau l’examine</b><span>Nous revenons vers vous par e-mail.</span></a></li>
                <li><a href="#evenements"><b>Vous rejoignez le club</b><span>Accès aux ateliers, au Cyber Lab et à la Cyber Arena.</span></a></li>
              </ol>
            </div>
          </Col>
          <Col lg={8}>
            <div className="formulaire">
                <Form noValidate onSubmit={envoyer} aria-labelledby="t-rejoindre">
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
                    </Col>
                    <Col xs={12} className="consent">
                      <label className={`case${err.consent ? ' invalide' : ''}`}>
                        <input type="checkbox" id="f-consent" checked={v.consent} onChange={e => changer('consent', e.target.checked)} aria-describedby="e-consent" />
                        <span>J’accepte que ces informations soient enregistrées et traitées par le club CYGNOS pour l’étude de ma candidature.</span>
                      </label>
                      {err.consent && <div className="erreur-champ" id="e-consent" role="alert">{err.consent}</div>}
                    </Col>
                    <div className="piege" aria-hidden="true"><label htmlFor="f-site">Ne pas remplir ce champ</label><input id="f-site" type="text" tabIndex={-1} autoComplete="off" value={v.site} onChange={e => setV({ ...v, site: e.target.value })} /></div>
                    <Col xs={12} className="d-flex flex-wrap align-items-center gap-3 mt-4">
                      <Button type="submit" className="btn-facette" disabled={envoi}>{envoi ? 'ENVOI EN COURS…' : 'ENVOYER MA CANDIDATURE'}</Button>
                      <small className="text-brume" style={{ maxWidth: '26em' }}>Votre candidature est enregistrée sur le site et transmise au bureau du club, qui vous répond par e-mail.</small>
                    </Col>
                  </Row>
                  {envoye && <p className="alerte-succes mt-4 mb-0" role="status"><b>VOTRE CANDIDATURE A BIEN ÉTÉ ENREGISTRÉE.</b> Votre reçu (.txt) vient d’être téléchargé. Le bureau du club la consultera et reviendra vers vous par e-mail.{recu && <>{' '}<Button type="button" variant="outline-primary" size="sm" className="btn-facette ms-2 mt-2" onClick={telechargerRecu}>TÉLÉCHARGER À NOUVEAU MON REÇU</Button></>}</p>}
                  {erreurEnvoi && <p className="erreur-champ mt-4 mb-0" role="alert">{erreurEnvoi}</p>}
                </Form>
            </div>
          </Col>
        </Row>
      </Container>
    </section>
  );
}

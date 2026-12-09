'use client';
import { useState } from 'react';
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

export default function Candidature({ questions }: { questions: QuestionFaq[] }) {
  // La question « Pourquoi voulez-vous rejoindre » existe déjà dans le formulaire (motivation) : on ne la pose pas deux fois.
  const questionsClub = questions.filter(q => q.question !== QUESTION_CLUB_DEFAUT);
  const notifier = useToast();
  const [v, setV] = useState<Valeurs>(VIDE);
  const [err, setErr] = useState<Erreurs>({});
  const [telecharge, setTelecharge] = useState(false);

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

  const envoyer = (e: React.FormEvent) => {
    e.preventDefault();
    const erreurs = valider(v);
    if (Object.keys(erreurs).length) {
      setErr(erreurs);
      const premier = ORDRE.find(k => erreurs[k]);
      const el = premier && (premier === 'domaines' ? document.querySelector<HTMLElement>('#f-domaines input') : document.getElementById(IDS[premier]));
      el?.focus();
      return notifier('Le formulaire contient des erreurs. Corrigez les champs signalés.', 'erreur');
    }
    if (v.site) return; // champ piège rempli : ce n'est pas une personne
    // Formulaire statique : rien n'est envoyé au serveur ni enregistré. Le fichier texte est fabriqué ici, dans le navigateur, puis téléchargé.
    const nettoyer = (t: string) => t.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]+/g, ' ').trim();
    const niveau = NIVEAUX.find(n => n.id === v.niveau)?.label ?? v.niveau;
    const domaines = v.domaines.map(id => DOMAINES.find(d => d.id === id)?.court ?? id).join(', ');
    const reponses = questionsClub.map(q => [q.question, (v.reponses[q.id] ?? '').trim()] as const).filter(([, r]) => r);
    const lignes = [
      'CANDIDATURE CYGNOS', '==================', `Date : ${new Date().toLocaleString('fr-FR')}`, '',
      `Nom : ${nettoyer(v.nom)}`, `E-mail : ${nettoyer(v.email)}`, `Téléphone : ${nettoyer(v.telephone)}`,
      `Campus : ${v.campus}`, `Filière : ${nettoyer(v.filiere)}`, `Année : ${v.annee}`, `Niveau : ${niveau}`,
      `Domaines : ${domaines}`, '', 'Motivation :', nettoyer(v.motivation), '',
      ...(v.question.trim() ? ['Question pour le bureau :', nettoyer(v.question), ''] : []),
      ...reponses.flatMap(([q, r]) => [`${q}`, nettoyer(r), ''])
    ];
    const nomFichier = `candidature-cygnos-${nettoyer(v.nom).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'membre'}.txt`;
    const blob = new Blob(['\uFEFF' + lignes.join('\r\n')], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const lien = document.createElement('a');
    lien.href = url; lien.download = nomFichier; document.body.appendChild(lien); lien.click(); lien.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
    setV(VIDE); setErr({});
    setTelecharge(true);
    notifier('Votre fichier TXT est téléchargé. Envoyez-le au bureau du club pour finaliser votre candidature.');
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
              <p className="chapo">Remplissez votre candidature et, si vous le souhaitez, vos questions : vous recevez un fichier TXT à transmettre au bureau. Aucun prérequis : il suffit d’être étudiant à l’ISGA et d’avoir envie d’apprendre.</p>
              <ol className="etapes">
                <li><a href="#f-nom"><b>Téléchargez votre candidature</b><span>Ajoutez votre question si vous en avez une.</span></a></li>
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
                        <span>J’accepte que ces informations soient écrites dans le fichier de candidature que je transmets au club CYGNOS.</span>
                      </label>
                      {err.consent && <div className="erreur-champ" id="e-consent" role="alert">{err.consent}</div>}
                    </Col>
                    <div className="piege" aria-hidden="true"><label htmlFor="f-site">Ne pas remplir ce champ</label><input id="f-site" type="text" tabIndex={-1} autoComplete="off" value={v.site} onChange={e => setV({ ...v, site: e.target.value })} /></div>
                    <Col xs={12} className="d-flex flex-wrap align-items-center gap-3 mt-4">
                      <Button type="submit" className="btn-facette">Télécharger ma candidature (TXT)</Button>
                      <small className="text-brume" style={{ maxWidth: '26em' }}>Formulaire statique : rien n’est enregistré sur le site. Vous recevez un fichier TXT à télécharger, que vous transmettez ensuite au bureau.</small>
                    </Col>
                  </Row>
                  {telecharge && <p className="text-brume mt-3 mb-0" role="status"><small>Fichier téléchargé : vérifiez votre dossier Téléchargements, puis transmettez-le au bureau.</small></p>}
                </Form>
            </div>
          </Col>
        </Row>
      </Container>
    </section>
  );
}

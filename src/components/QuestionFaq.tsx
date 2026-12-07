'use client';
import { useState } from 'react';
import { appel } from '@/lib/client';

/** « Posez votre question » : la question arrive dans les messages de l'administration, comme le formulaire de contact. */
export default function QuestionFaq() {
  const [nom, setNom] = useState('');
  const [email, setEmail] = useState('');
  const [question, setQuestion] = useState('');
  const [consent, setConsent] = useState(false);
  const [piege, setPiege] = useState('');
  const [erreurs, setErreurs] = useState<Record<string, string>>({});
  const [message, setMessage] = useState('');
  const [envoi, setEnvoi] = useState(false);
  const [fait, setFait] = useState(false);
  const [ouvert, setOuvert] = useState(false); // nom, e-mail et envoi n'apparaissent qu'une fois la personne commence à écrire

  const envoyer = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage(''); setErreurs({}); setEnvoi(true);
    const r = await appel('/api/contact', 'POST', { nom, email, sujet: 'Question depuis la FAQ', message: question, consent, site: piege });
    setEnvoi(false);
    if (r.ok) { setFait(true); setNom(''); setEmail(''); setQuestion(''); setConsent(false); return; }
    if (r.data.erreurs) {
      const e2: Record<string, string> = { ...r.data.erreurs, question: r.data.erreurs.message ?? '' };
      setErreurs(e2);
      document.getElementById(`fq-${e2.nom ? 'nom' : e2.email ? 'email' : e2.question ? 'question' : 'consent'}`)?.focus();
    } else setMessage(r.data.erreur ?? 'Une erreur est survenue. Réessayez dans un instant.');
  };

  return (
    <div className="faq-question" id="faq-question">
      <h3>Une question ? Posez-la au bureau</h3>
      {fait ? (
        <p className="faq-question-ok" role="status" tabIndex={-1} ref={el => el?.focus()}>Merci, votre question est envoyée. Le bureau vous répondra par e-mail.</p>
      ) : (
        <form noValidate onSubmit={envoyer}>
          <div>
            <label htmlFor="fq-question">Votre question</label>
            <textarea id="fq-question" placeholder="Écrivez votre question ici…" onFocus={() => setOuvert(true)} className={`form-control${erreurs.question ? ' is-invalid' : ''}`} rows={4} maxLength={2000} value={question} onChange={e => setQuestion(e.target.value)} aria-invalid={!!erreurs.question} aria-describedby="fq-aide" />
            <div id="fq-aide" className="faq-question-aide">20 caractères au minimum.</div>
            {erreurs.question && <div className="erreur-champ">{erreurs.question}</div>}
          </div>
          {(ouvert || question.length > 0) && <>
          <div className="faq-question-grille">
            <div>
              <label htmlFor="fq-nom">Votre nom</label>
              <input id="fq-nom" className={`form-control${erreurs.nom ? ' is-invalid' : ''}`} autoComplete="name" maxLength={80} value={nom} onChange={e => setNom(e.target.value)} aria-invalid={!!erreurs.nom} />
              {erreurs.nom && <div className="erreur-champ">{erreurs.nom}</div>}
            </div>
            <div>
              <label htmlFor="fq-email">Votre adresse e-mail</label>
              <input id="fq-email" type="email" inputMode="email" className={`form-control${erreurs.email ? ' is-invalid' : ''}`} autoComplete="email" maxLength={120} value={email} onChange={e => setEmail(e.target.value)} aria-invalid={!!erreurs.email} />
              {erreurs.email && <div className="erreur-champ">{erreurs.email}</div>}
            </div>
          </div>
          <label className={`case${erreurs.consent ? ' invalide' : ''}`}>
            <input type="checkbox" id="fq-consent" checked={consent} onChange={e => setConsent(e.target.checked)} />
            <span>J’accepte que le club utilise ces informations pour me répondre.</span>
          </label>
          {erreurs.consent && <div className="erreur-champ">{erreurs.consent}</div>}
          <div className="piege" aria-hidden="true"><label htmlFor="fq-site">Ne pas remplir ce champ</label><input id="fq-site" type="text" tabIndex={-1} autoComplete="off" value={piege} onChange={e => setPiege(e.target.value)} /></div>
          {message && <div className="erreur-champ" role="alert">{message}</div>}
          <button type="submit" className="btn btn-primary btn-facette" disabled={envoi}>{envoi ? 'Envoi…' : 'Envoyer ma question'}</button>
          </>}
        </form>
      )}
    </div>
  );
}

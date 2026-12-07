'use client';
import { useState } from 'react';
import { appel } from '@/lib/client';

/** Champ « Votre réponse » sous une question de la FAQ. Anonyme : le bureau lit les réponses dans l'administration. */
export default function ReponseFaq({ questionId }: { questionId: string }) {
  const [texte, setTexte] = useState('');
  const [piege, setPiege] = useState('');
  const [erreur, setErreur] = useState('');
  const [envoi, setEnvoi] = useState(false);
  const [fait, setFait] = useState(false);
  const id = `rep-${questionId}`;

  const envoyer = async (e: React.FormEvent) => {
    e.preventDefault();
    setErreur(''); setEnvoi(true);
    const r = await appel('/api/faq/reponse', 'POST', { questionId, reponse: texte, site: piege });
    setEnvoi(false);
    if (r.ok) { setFait(true); setTexte(''); return; }
    setErreur(r.data.erreurs?.reponse ?? r.data.erreurs?.questionId ?? r.data.erreur ?? 'Une erreur est survenue. Réessayez dans un instant.');
    document.getElementById(id)?.focus();
  };

  if (fait) return (
    <p className="faq-question-ok" role="status" tabIndex={-1} ref={el => el?.focus()}>
      Merci pour votre réponse, le bureau la lira. <button type="button" className="btn btn-ligne btn-sm ms-2" onClick={() => setFait(false)}>Écrire une autre réponse</button>
    </p>
  );
  return (
    <form noValidate onSubmit={envoyer} className="faq-rep">
      <label htmlFor={id} className="visually-hidden">Votre réponse</label>
      <textarea id={id} className={`form-control${erreur ? ' is-invalid' : ''}`} rows={3} maxLength={500} placeholder="Écrivez votre réponse ici…" value={texte}
        onChange={e => setTexte(e.target.value)} aria-describedby={`${id}-aide`} aria-invalid={!!erreur} />
      <div id={`${id}-aide`} className="faq-question-aide">Réponse anonyme : ne donnez ni votre nom ni vos coordonnées. 500 caractères au maximum.</div>
      <div className="piege" aria-hidden="true"><label htmlFor={`${id}-site`}>Ne pas remplir ce champ</label><input id={`${id}-site`} type="text" tabIndex={-1} autoComplete="off" value={piege} onChange={e => setPiege(e.target.value)} /></div>
      {erreur && <div className="erreur-champ" role="alert">{erreur}</div>}
      <button type="submit" className="btn btn-primary btn-facette btn-sm" disabled={envoi || texte.trim().length < 5}>{envoi ? 'Envoi…' : 'Envoyer ma réponse'}</button>
    </form>
  );
}

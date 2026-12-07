'use client';
import { useState } from 'react';
import { appel } from '@/lib/client';

/** Question posée par le club dans la FAQ : les visiteurs écrivent leur réponse, anonymement. Le bureau les lit dans l'administration. */
export default function ReponseFaq({ question }: { question: string }) {
  const [texte, setTexte] = useState('');
  const [piege, setPiege] = useState('');
  const [erreur, setErreur] = useState('');
  const [envoi, setEnvoi] = useState(false);
  const [fait, setFait] = useState(false);

  const envoyer = async (e: React.FormEvent) => {
    e.preventDefault();
    setErreur(''); setEnvoi(true);
    const r = await appel('/api/faq/reponse', 'POST', { reponse: texte, site: piege });
    setEnvoi(false);
    if (r.ok) { setFait(true); setTexte(''); return; }
    setErreur(r.data.erreurs?.reponse ?? r.data.erreur ?? 'Une erreur est survenue. Réessayez dans un instant.');
    document.getElementById('faq-rep')?.focus();
  };

  return (
    <div className="faq-question faq-club" id="faq-club">
      <h3 id="faq-club-q">{question}</h3>
      {fait ? (
        <p className="faq-question-ok" role="status" tabIndex={-1} ref={el => el?.focus()}>Merci pour votre réponse, le bureau la lira. <button type="button" className="btn btn-ligne btn-sm ms-2" onClick={() => setFait(false)}>Répondre à nouveau</button></p>
      ) : (
        <form noValidate onSubmit={envoyer}>
          <label htmlFor="faq-rep" className="visually-hidden">Votre réponse</label>
          <textarea id="faq-rep" className={`form-control${erreur ? ' is-invalid' : ''}`} rows={3} maxLength={500} placeholder="Écrivez votre réponse ici…" value={texte} onChange={e => setTexte(e.target.value)} aria-describedby="faq-rep-aide" aria-invalid={!!erreur} />
          <div id="faq-rep-aide" className="faq-question-aide">Réponse anonyme : ne donnez ni votre nom ni vos coordonnées. 500 caractères au maximum.</div>
          <div className="piege" aria-hidden="true"><label htmlFor="faq-rep-site">Ne pas remplir ce champ</label><input id="faq-rep-site" type="text" tabIndex={-1} autoComplete="off" value={piege} onChange={e => setPiege(e.target.value)} /></div>
          {erreur && <div className="erreur-champ" role="alert">{erreur}</div>}
          <button type="submit" className="btn btn-primary btn-facette" disabled={envoi || texte.trim().length < 5}>{envoi ? 'Envoi…' : 'Envoyer ma réponse'}</button>
        </form>
      )}
    </div>
  );
}

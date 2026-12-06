'use client';
import { useState } from 'react';

/** Inscription à la newsletter, dans le pied de page. Le consentement est une case à cocher explicite. */
export default function Newsletter() {
  const [email, setEmail] = useState('');
  const [consent, setConsent] = useState(false);
  const [piege, setPiege] = useState('');
  const [erreurs, setErreurs] = useState<Record<string, string>>({});
  const [message, setMessage] = useState('');
  const [envoi, setEnvoi] = useState(false);
  const [fait, setFait] = useState<string | null>(null);

  const envoyer = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage(''); setErreurs({}); setEnvoi(true);
    try {
      const r = await fetch('/api/newsletter', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, consent, site: piege }) });
      const d = await r.json().catch(() => ({}));
      if (r.ok) {
        setFait(d.confirmation
          ? 'Dernière étape : un e-mail vient de vous être envoyé. Ouvrez-le et cliquez sur le lien pour confirmer votre inscription. Pensez à regarder vos courriers indésirables.'
          : 'Merci, vous êtes inscrit(e). Vous recevrez les prochaines activités et actualités du club.');
        setEmail(''); setConsent(false);
      } else if (d.erreurs) { setErreurs(d.erreurs); (document.getElementById(d.erreurs.email ? 'nl-email' : 'nl-consent'))?.focus(); }
      else setMessage(d.erreur ?? 'Une erreur est survenue. Réessayez dans un instant.');
    } catch { setMessage('Impossible de joindre le serveur. Vérifiez votre connexion et réessayez.'); }
    finally { setEnvoi(false); }
  };

  return (
    <section className="pied-news" aria-labelledby="t-news">
      <div className="pied-news-texte">
        <h2 id="t-news">Recevoir les nouvelles du club</h2>
        <p>Les prochaines activités et actualités de CYGNOS, directement par e-mail.</p>
      </div>
      {fait ? (
        <p className="pied-news-ok" role="status" tabIndex={-1} ref={el => el?.focus()}>{fait}</p>
      ) : (
        <form className="pied-news-form" noValidate onSubmit={envoyer}>
          <div className="pied-news-ligne">
            <label htmlFor="nl-email" className="visually-hidden">Adresse e-mail</label>
            <input id="nl-email" type="email" className={`form-control${erreurs.email ? ' is-invalid' : ''}`} placeholder="Votre adresse e-mail" autoComplete="email" inputMode="email" maxLength={120}
              value={email} onChange={e => setEmail(e.target.value)} aria-invalid={!!erreurs.email} aria-describedby="nl-aide" />
            <button type="submit" className="btn btn-primary btn-facette" disabled={envoi}>{envoi ? 'Envoi…' : 'Je m’abonne'}</button>
          </div>
          <label className={`case${erreurs.consent ? ' invalide' : ''}`}>
            <input type="checkbox" id="nl-consent" checked={consent} onChange={e => setConsent(e.target.checked)} aria-describedby="nl-aide" />
            <span>J’accepte de recevoir par e-mail les activités et actualités du club CYGNOS.</span>
          </label>
          <div className="piege" aria-hidden="true"><label htmlFor="nl-site">Ne pas remplir ce champ</label><input id="nl-site" type="text" tabIndex={-1} autoComplete="off" value={piege} onChange={e => setPiege(e.target.value)} /></div>
          <div id="nl-aide" className={`pied-news-aide${erreurs.email || erreurs.consent || message ? ' erreur' : ''}`} aria-live="polite">
            {erreurs.email || erreurs.consent || message || 'Votre adresse ne sert qu’à cela. Vous pouvez vous désinscrire à tout moment.'}
          </div>
        </form>
      )}
    </section>
  );
}

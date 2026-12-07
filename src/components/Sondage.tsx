'use client';
import { useState } from 'react';
import { Container } from 'react-bootstrap';
import { appel } from '@/lib/client';

const MAX = 3;

/** Sondage « Quel atelier voulez-vous ? » : jusqu'à 3 thèmes et une idée libre. Les résultats ne sont visibles que dans l'administration. */
export default function Sondage({ themes, mesChoix }: { themes: { id: string; libelle: string }[]; mesChoix: string[] }) {
  const [choix, setChoix] = useState<string[]>(mesChoix);
  const [suggestion, setSuggestion] = useState('');
  const [piege, setPiege] = useState('');
  const [erreur, setErreur] = useState('');
  const [envoi, setEnvoi] = useState(false);
  const [fait, setFait] = useState(mesChoix.length > 0);
  if (!themes.length) return null;

  const basculer = (id: string) => setChoix(c => c.includes(id) ? c.filter(x => x !== id) : c.length < MAX ? [...c, id] : c);
  const envoyer = async (e: React.FormEvent) => {
    e.preventDefault();
    setErreur(''); setEnvoi(true);
    const r = await appel('/api/sondage', 'POST', { options: choix, suggestion, site: piege });
    setEnvoi(false);
    if (r.ok) { setFait(true); setSuggestion(''); return; }
    setErreur(r.data.erreurs?.options ?? r.data.erreurs?.suggestion ?? r.data.erreur ?? 'Une erreur est survenue. Réessayez dans un instant.');
  };

  return (
    <section className="sec sondage" id="sondage" data-section="sondage" aria-labelledby="t-sondage">
      <Container>
        <div className="tete">
          <h2 className="h2" id="t-sondage">Quel atelier voulez-vous ?</h2>
          <p className="chapo">Choisissez jusqu’à {MAX} thèmes : le bureau organisera en priorité les plus demandés. Vote anonyme, sans inscription.</p>
        </div>
        {fait ? (
          <div className="sondage-ok" role="status">
            <p><b>Merci, votre vote est enregistré.</b> Le bureau tiendra compte des thèmes les plus demandés pour les prochains ateliers.</p>
            <button type="button" className="btn btn-ligne btn-sm" onClick={() => setFait(false)}>Modifier mon vote</button>
          </div>
        ) : (
          <form noValidate onSubmit={envoyer} className="sondage-form">
            <fieldset>
              <legend className="visually-hidden">Thèmes d’atelier (3 au maximum)</legend>
              <div className="cases">
                {themes.map(t => (
                  <label className="case" key={t.id}>
                    <input type="checkbox" checked={choix.includes(t.id)} disabled={!choix.includes(t.id) && choix.length >= MAX} onChange={() => basculer(t.id)} />
                    <span>{t.libelle}</span>
                  </label>
                ))}
              </div>
              <p className="sondage-compte" aria-live="polite">{choix.length} thème{choix.length > 1 ? 's' : ''} choisi{choix.length > 1 ? 's' : ''} sur {MAX}</p>
            </fieldset>
            <div className="sondage-idee">
              <label htmlFor="sondage-idee">Un autre thème en tête ? <span className="text-brume">(facultatif)</span></label>
              <input id="sondage-idee" className="form-control" maxLength={80} value={suggestion} onChange={e => setSuggestion(e.target.value)} placeholder="Ex. : sécurité des applications mobiles" />
            </div>
            <div className="piege" aria-hidden="true"><label htmlFor="sondage-site">Ne pas remplir ce champ</label><input id="sondage-site" type="text" tabIndex={-1} autoComplete="off" value={piege} onChange={e => setPiege(e.target.value)} /></div>
            {erreur && <div className="erreur-champ" role="alert">{erreur}</div>}
            <button type="submit" className="btn btn-primary btn-facette" disabled={envoi || (!choix.length && !suggestion.trim())}>{envoi ? 'Envoi…' : 'Envoyer mon vote'}</button>
          </form>
        )}
      </Container>
    </section>
  );
}

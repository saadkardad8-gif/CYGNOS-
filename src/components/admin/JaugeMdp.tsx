'use client';
import { LONGUEUR_MIN, NOMS_NIVEAU, niveauDe } from '@/lib/mdp';

/** Jauge de solidité + liste des règles, affichée sous un champ « nouveau mot de passe ». Le serveur refait les mêmes contrôles. */
export default function JaugeMdp({ valeur, contexte = [], id }: { valeur: string; contexte?: string[]; id: string }) {
  const { niveau, probleme, classes } = niveauDe(valeur, contexte);
  const regles: [string, boolean][] = [
    [`${LONGUEUR_MIN} caractères ou plus`, valeur.length >= LONGUEUR_MIN],
    ['Minuscules et majuscules', classes.minuscule && classes.majuscule],
    ['Au moins un chiffre', classes.chiffre],
    ['Au moins un symbole (! ? # …)', classes.symbole]
  ];
  return (
    <div id={id} className="jauge-mdp" aria-live="polite">
      <div className={`jauge n${niveau}`} role="img" aria-label={valeur ? `Solidité : ${NOMS_NIVEAU[niveau]}` : 'Solidité non évaluée'}>
        <span /><span /><span />
      </div>
      <p className="jauge-etat">
        {valeur ? <>Solidité : <strong>{NOMS_NIVEAU[niveau]}</strong>{probleme ? ` — ${probleme}` : ''}</> : 'Choisissez un mot de passe que vous êtes seul à connaître.'}
      </p>
      <ul className="jauge-regles">
        {regles.map(([texte, ok]) => <li key={texte} className={ok ? 'ok' : ''}><span aria-hidden="true">{ok ? '✔' : '○'}</span> {texte}</li>)}
      </ul>
      <p className="jauge-astuce">Astuce : une phrase de 24 caractères ou plus (quatre mots au hasard, par exemple) est très solide et facile à retenir.</p>
    </div>
  );
}

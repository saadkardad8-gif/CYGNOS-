'use client';
import { useRef, useState } from 'react';
import { Container } from 'react-bootstrap';
import { messageScore, QUIZ } from '@/lib/quiz';

type Etat = { phase: 'debut' } | { phase: 'jeu'; i: number; choisi: number | null; score: number; ordres: number[][] } | { phase: 'fin'; score: number };

const melanger = (n: number) => {
  const a = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
};

/** Quiz de sensibilisation sans compte ni données : tout se passe dans le navigateur. Les réponses sont mélangées au démarrage. */
export default function Quiz() {
  const [etat, setEtat] = useState<Etat>({ phase: 'debut' });
  const [partage, setPartage] = useState('');
  const suivant = useRef<HTMLButtonElement>(null);
  const total = QUIZ.length;

  const demarrer = () => { setPartage(''); setEtat({ phase: 'jeu', i: 0, choisi: null, score: 0, ordres: QUIZ.map(q => melanger(q.choix.length)) }); };
  const repondre = (k: number) => {
    if (etat.phase !== 'jeu' || etat.choisi !== null) return;
    const bonne = etat.ordres[etat.i][k] === QUIZ[etat.i].bonne;
    setEtat({ ...etat, choisi: k, score: etat.score + (bonne ? 1 : 0) });
    setTimeout(() => suivant.current?.focus(), 0);
  };
  const avancer = () => {
    if (etat.phase !== 'jeu') return;
    if (etat.i + 1 >= total) setEtat({ phase: 'fin', score: etat.score });
    else setEtat({ ...etat, i: etat.i + 1, choisi: null });
  };
  const partager = async (score: number) => {
    const texte = `J’ai obtenu ${score}/${total} au quiz de cybersécurité du club CYGNOS (ISGA). Et vous ?`;
    const url = `${location.origin}/#quiz`;
    try {
      if (typeof navigator.share === 'function') { await navigator.share({ text: texte, url }); return; }
      await navigator.clipboard.writeText(`${texte} ${url}`);
      setPartage('Texte copié : collez-le dans votre message ou votre publication.');
    } catch (e) {
      if ((e as Error).name !== 'AbortError') setPartage(`Copie impossible. Voici le texte à partager : ${texte} ${url}`);
    }
  };

  return (
    <section className="sec quiz" id="quiz" data-section="quiz" aria-labelledby="t-quiz">
      <Container>
        <div className="tete">
          <h2 className="h2" id="t-quiz">Testez vos réflexes</h2>
          <p className="chapo">{total} questions sur le phishing et les mots de passe. Pas de compte, rien n’est enregistré.</p>
        </div>
        <div className="quiz-carte">
          {etat.phase === 'debut' && (
            <div className="quiz-centre">
              <p>Saurez-vous repérer les pièges ? Chaque réponse est corrigée tout de suite, avec une explication.</p>
              <button type="button" className="btn btn-primary btn-facette" onClick={demarrer}>Commencer le quiz</button>
            </div>
          )}
          {etat.phase === 'jeu' && (() => {
            const q = QUIZ[etat.i], ordre = etat.ordres[etat.i], repondu = etat.choisi !== null;
            const bonneChoisie = repondu && ordre[etat.choisi!] === q.bonne;
            return (
              <div>
                <p className="quiz-prog">Question {etat.i + 1} sur {total} <span className="tag">{q.sujet}</span></p>
                <div className="quiz-barre" aria-hidden="true"><i style={{ width: `${((etat.i + (repondu ? 1 : 0)) / total) * 100}%` }} /></div>
                <h3 className="quiz-q" id="quiz-q">{q.question}</h3>
                <ul className="quiz-choix" aria-labelledby="quiz-q">
                  {ordre.map((idx, k) => {
                    const estBonne = idx === q.bonne, choisie = etat.choisi === k;
                    return (
                      <li key={idx}>
                        <button type="button" className={`quiz-option${repondu ? (estBonne ? ' juste' : choisie ? ' faux' : ' neutre') : ''}`} disabled={repondu && !choisie && !estBonne} aria-disabled={repondu} onClick={() => repondre(k)}>
                          {q.choix[idx]}
                          {repondu && estBonne && <span className="visually-hidden"> (bonne réponse)</span>}
                          {repondu && choisie && !estBonne && <span className="visually-hidden"> (votre réponse, incorrecte)</span>}
                        </button>
                      </li>
                    );
                  })}
                </ul>
                <div aria-live="polite">
                  {repondu && (
                    <div className={`quiz-retour ${bonneChoisie ? 'juste' : 'faux'}`}>
                      <p><b>{bonneChoisie ? 'Bonne réponse.' : 'Pas tout à fait.'}</b> {q.explication}</p>
                      <button type="button" ref={suivant} className="btn btn-primary btn-facette btn-sm" onClick={avancer}>{etat.i + 1 >= total ? 'Voir mon score' : 'Question suivante'}</button>
                    </div>
                  )}
                </div>
              </div>
            );
          })()}
          {etat.phase === 'fin' && (
            <div className="quiz-centre" role="status">
              <p className="quiz-score"><b>{etat.score}</b>/{total}</p>
              <p>{messageScore(etat.score, total)}</p>
              <div className="d-flex gap-2 flex-wrap justify-content-center">
                <button type="button" className="btn btn-primary btn-facette" onClick={() => void partager(etat.score)}>Partager mon score</button>
                <button type="button" className="btn btn-ligne" onClick={demarrer}>Refaire le quiz</button>
                <a className="btn btn-ligne" href="#rejoindre">Rejoindre le club</a>
              </div>
              {partage && <p className="quiz-partage" aria-live="polite">{partage}</p>}
            </div>
          )}
        </div>
      </Container>
    </section>
  );
}

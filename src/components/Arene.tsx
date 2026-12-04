'use client';
import { useState } from 'react';
import { Button, Col, Container, Form, Row } from 'react-bootstrap';
import { DEFI_B64, DEFI_FLAG } from '@/lib/data';
import { useToast } from './ToastProvider';

const CATEGORIES = ['Web', 'Cryptographie', 'Forensique', 'Rétro-ingénierie', 'OSINT', 'Réseau'];

export default function Arene() {
  const notifier = useToast();
  const [flag, setFlag] = useState('');
  const [msg, setMsg] = useState<{ ok: boolean; texte: string } | null>(null);
  const [indice, setIndice] = useState(false);
  const [categorie, setCategorie] = useState('Cryptographie');

  const valider = (e: React.FormEvent) => {
    e.preventDefault();
    const v = flag.trim();
    if (!v) return setMsg({ ok: false, texte: 'Saisissez un drapeau avant de valider.' });
    if (v === DEFI_FLAG) { setMsg({ ok: true, texte: 'Bravo ! Drapeau valide. Vous avez décodé le message : rejoignez le club pour les défis suivants.' }); notifier('Défi réussi : drapeau valide.'); }
    else setMsg({ ok: false, texte: 'Ce n’est pas le bon drapeau. Vérifiez le format CYGNOS{…} et réessayez.' });
  };

  return (
    <section className="sec fond" id="arene" data-section="evenements" aria-labelledby="t-arene">
      <Container>
        <Row className="gx-lg-5 gy-5 align-items-center">
          <Col lg={6}>
            <h2 className="h2 arene-titre" id="t-arene">Entrez dans l’arène cyber</h2>
            <p className="chapo">La Cyber Arena, ce sont nos défis de type CTF (Capture The Flag) : on cherche une faille, un secret ou un indice caché, et on valide sa trouvaille avec un drapeau.</p>
            <div className="cats" role="group" aria-label="Catégories de défis">
              {CATEGORIES.map(c => <button className={`tag${categorie === c ? ' actif' : ''}`} type="button" key={c} aria-pressed={categorie === c} onClick={() => setCategorie(c)}>{c}</button>)}
            </div>
            <ul className="regles">
              <li>Jouez seul ou en équipe.</li>
              <li>Les drapeaux ont toujours la forme CYGNOS{'{…}'}.</li>
              <li>Aucune attaque hors du périmètre fourni.</li>
            </ul>
          </Col>
          <Col lg={6} aria-live="polite">
            {categorie === 'Cryptographie' ? <>
            <div className="console">
              <div className="console-bar"><i /><i /><i /><span>cyber-arena — défi d’initiation</span></div>
              <div className="console-corps">
                <span className="c-ok">cyber-arena@defi:~$</span> cat message_intercepte.txt{'\n'}
                <span className="c-ambre">{DEFI_B64}</span>{'\n\n'}
                <span className="c-mut">Mission : un message a été intercepté. Retrouvez le drapeau qu’il contient.{'\n'}Niveau : initiation.</span>
              </div>
              <Form className="defi" onSubmit={valider} noValidate>
                <Form.Label htmlFor="defi-flag" className="text-brume small">Votre drapeau</Form.Label>
                <div className="d-flex gap-2 flex-wrap">
                  <Form.Control id="defi-flag" className="flex-grow-1" style={{ flexBasis: 220 }} value={flag} onChange={e => setFlag(e.target.value)} autoComplete="off" autoCapitalize="off" spellCheck={false} placeholder="CYGNOS{...}" />
                  <Button type="submit" size="sm" className="btn-facette">Valider</Button>
                </div>
                <button type="button" className="lien-btn mt-2" onClick={() => { setIndice(true); setMsg({ ok: false, texte: 'Indice : ce texte se termine par des signes « = ». C’est un encodage très courant, qui n’est pas un chiffrement.' }); }}>
                  {indice ? 'Indice affiché' : 'Afficher un indice'}
                </button>
                <p className={`res${msg ? (msg.ok ? ' ok' : ' ko') : ''}`} role="status">{msg?.texte}</p>
              </Form>
            </div>
            </> : <div className="console defi-indisponible">
              <div className="console-bar"><i /><i /><i /><span>cyber-arena — {categorie}</span></div>
              <div className="console-corps"><p>Aucun défi n’est encore disponible dans cette catégorie. Choisissez la cryptographie pour essayer le défi d’initiation.</p></div>
            </div>}
          </Col>
        </Row>
      </Container>
    </section>
  );
}

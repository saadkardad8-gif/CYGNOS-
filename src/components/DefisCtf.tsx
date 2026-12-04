import { Col, Container, Row } from 'react-bootstrap';
import { DIFFICULTES, nomDomaine } from '@/lib/data';
import type { Defi, LigneClassement } from '@/lib/db';

export default function DefisCtf({ defis, classement }: { defis: Defi[]; classement: LigneClassement[] }) {
  return (
    <section className="sec" id="defis" data-section="defis" aria-labelledby="t-defis">
      <Container>
        <div className="tete">
          <h2 className="h2" id="t-defis">Défis et classement</h2>
          <p className="chapo">Les défis CTF proposés par le club et les meilleurs scores de la saison. Les points sont enregistrés par le bureau après chaque défi réussi.</p>
        </div>
        <Row className="gx-lg-5 gy-5">
          <Col lg={7}>
            <h3 className="h-bloc">Défis du club</h3>
            {defis.length ? (
              <ul className="defis">
                {defis.map(d => (
                  <li key={d.id}>
                    <div>
                      <h4>{d.titre}</h4>
                      {d.description && <p>{d.description}</p>}
                      <span className="tag">{nomDomaine(d.categorie)}</span>{' '}<span className={`tag diff diff-${d.difficulte}`}>{DIFFICULTES[d.difficulte]}</span>
                    </div>
                    <div className="pts"><b>{d.points}</b><span>points</span></div>
                  </li>
                ))}
              </ul>
            ) : <p className="vide">Les prochains défis seront publiés ici.</p>}
          </Col>
          <Col lg={5}>
            <h3 className="h-bloc">Classement</h3>
            {classement.length ? (
              <ol className="classement">
                {classement.map((l, i) => (
                  <li key={l.participant} className={i < 3 ? `podium p${i + 1}` : ''}>
                    <span className="rang" aria-label={`Rang ${i + 1}`}>{i + 1}</span>
                    <span className="nom">{l.participant}<small>{l.defis} défi{l.defis > 1 ? 's' : ''} réussi{l.defis > 1 ? 's' : ''}</small></span>
                    <b>{l.points}<small> pts</small></b>
                  </li>
                ))}
              </ol>
            ) : <p className="vide">Le classement apparaîtra dès les premiers défis réussis.</p>}
          </Col>
        </Row>
      </Container>
    </section>
  );
}

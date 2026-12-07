import { Col, Container, Row } from 'react-bootstrap';
import { FAQ, faqStructuree } from '@/lib/faq';
import QuestionFaq from './QuestionFaq';
import ReponseFaq from './ReponseFaq';

export default function Faq({ questionClub }: { questionClub: string }) {
  return (
    <section className="sec" id="faq" data-section="faq" aria-labelledby="t-faq">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqStructuree()) }} />
      <Container>
        <Row className="gx-lg-5 gy-5">
          <Col lg={4}>
            <div className="colonne-fixe">
              <h2 className="h2" id="t-faq">Questions fréquentes</h2>
              <p className="chapo">Tout ce qu’il faut savoir avant de rejoindre CYGNOS.</p>
              <a className="btn btn-primary btn-facette mt-4" href="#rejoindre">Envoyer ma candidature</a>
            </div>
          </Col>
          <Col lg={8}>
            {questionClub && <ReponseFaq question={questionClub} />}
            <QuestionFaq />
            <div className="faq">
              {FAQ.map(({ id, q, r, lien }) => (
                <details key={id} name="faq" id={`faq-${id}`}>
                  <summary>{q}</summary>
                  <div className="faq-reponse">
                    <p>{r}</p>
                    {lien && <a href={lien.href}>{lien.texte}</a>}
                  </div>
                </details>
              ))}
            </div>
          </Col>
        </Row>
      </Container>
    </section>
  );
}

import { Col, Container, Row } from 'react-bootstrap';
import type { QuestionFaq as Question } from '@/lib/db';
import ReponseFaq from './ReponseFaq';

/** FAQ : le club pose des questions, chaque visiteur écrit sa réponse dans un champ (aucune réponse toute faite). */
export default function Faq({ questions }: { questions: Question[] }) {
  return (
    <section className="sec" id="faq" data-section="faq" aria-labelledby="t-faq">
      <Container>
        <Row className="gx-lg-5 gy-5">
          <Col lg={4}>
            <div className="colonne-fixe">
              <h2 className="h2" id="t-faq">Questions fréquentes</h2>
              <p className="chapo">Ouvrez une question et écrivez votre réponse : le bureau les lit toutes.</p>
              <p className="chapo">Une autre question ? Posez-la dans le formulaire de candidature.</p>
              <a className="btn btn-primary btn-facette mt-4" href="#rejoindre">Candidature et questions</a>
            </div>
          </Col>
          <Col lg={8}>
            <div className="faq">
              {questions.map(q => (
                <details key={q.id} name="faq" id={`faq-${q.id}`}>
                  <summary>{q.question}</summary>
                  <div className="faq-reponse"><ReponseFaq questionId={q.id} /></div>
                </details>
              ))}
            </div>
          </Col>
        </Row>
      </Container>
    </section>
  );
}

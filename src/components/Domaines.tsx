'use client';
import { Col, Container, Nav, Row, Tab } from 'react-bootstrap';
import { DOMAINES } from '@/lib/data';

export default function Domaines() {
  return (
    <section className="sec fond" id="domaines" data-section="domaines" aria-labelledby="t-domaines">
      <Container>
        <div className="tete">
          <h2 className="h2" id="t-domaines">Huit terrains d’entraînement</h2>
          <p className="chapo">Choisissez un domaine pour voir ce que l’on y pratique au club.</p>
        </div>
        <Tab.Container defaultActiveKey={DOMAINES[0].id}>
          <Row className="g-0 domaines">
            <Col lg={4}>
              <Nav variant="pills" className="flex-column" aria-label="Domaines de la cybersécurité">
                {DOMAINES.map(d => <Nav.Item key={d.id}><Nav.Link eventKey={d.id}>{d.court}</Nav.Link></Nav.Item>)}
              </Nav>
            </Col>
            <Col lg={8}>
              <Tab.Content className="h-100">
                {DOMAINES.map(d => (
                  <Tab.Pane key={d.id} eventKey={d.id} className="h-100">
                    <div className="volet">
                      <h3>{d.titre}</h3>
                      <p>{d.desc}</p>
                      <ul>{d.ex.map(x => <li key={x}>{x}</li>)}</ul>
                    </div>
                  </Tab.Pane>
                ))}
              </Tab.Content>
            </Col>
          </Row>
        </Tab.Container>
      </Container>
    </section>
  );
}

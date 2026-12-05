import Image from 'next/image';
import { Col, Container, Row } from 'react-bootstrap';

const FAITS = [
  ['4,44 M$', 'Coût moyen d’une fuite de données dans le monde en 2025, selon IBM. Il faut en moyenne 241 jours pour la repérer et la contenir.'],
  ['95 %', 'Des professionnels interrogés par ISC2 en 2025 (16 029 réponses) signalent au moins un manque de compétences dans leur équipe : la demande de personnes formées reste forte.'],
  ['97,5 / 100', 'Score du Maroc à l’indice mondial de cybersécurité 2024 de l’UIT, dans la catégorie la plus élevée (Tier 1). La moyenne mondiale est de 65,7.']
];
const SOURCES = [
  ['IBM, Cost of a Data Breach 2025', 'https://www.ibm.com/think/x-force/2025-cost-of-a-data-breach-navigating-ai'],
  ['ISC2, Cybersecurity Workforce Study 2025', 'https://www.isc2.org/Insights/2025/12/2025-ISC2-Cybersecurity-Workforce-Study'],
  ['UIT, Global Cybersecurity Index 2024', 'https://www.itu.int/fr/mediacentre/Pages/PR-2024-09-10-Global-Cybersecurity-Index.aspx']
];

const PILIERS = [
  ['Apprendre', 'Des ateliers progressifs, de la ligne de commande aux tests d’intrusion.'],
  ['Pratiquer', 'Un laboratoire isolé où l’on peut attaquer et défendre sans risque.'],
  ['Compétir', 'Des défis CTF internes pour se mesurer et préparer les compétitions externes.'],
  ['Partager', 'Des conférences et des retours d’expérience avec des professionnels du domaine.']
];

export default function APropos() {
  return (
    <section className="sec" id="apropos" data-section="apropos" aria-labelledby="t-apropos">
      <Container>
        <div className="tete"><h2 className="h2" id="t-apropos">Un club d’étudiants qui apprennent à défendre</h2></div>
        <Row className="gx-lg-5 gy-5">
          <Col lg={6} className="apropos-texte">
            <p><strong>CYGNOS est le club de cybersécurité de l’ISGA.</strong> Il réunit les étudiantes et les étudiants curieux de comprendre comment les systèmes sont attaqués, afin de savoir les protéger.</p>
            <p>Ateliers pratiques, compétitions, conférences et projets en laboratoire : chaque membre avance à son rythme, que l’on parte de zéro ou que l’on participe déjà à des CTF.</p>
            <p>Tout se pratique dans un cadre éthique : uniquement sur des machines et des réseaux autorisés.</p>
            <p><strong>Notre mission :</strong> faire grandir la culture de la cybersécurité à l’ISGA, en formant des étudiants capables de comprendre une attaque, de la détecter et de s’en défendre. Le club est ouvert à toutes les années et à tous les campus, sans prérequis.</p>
          </Col>
          <Col lg={6}>
            <ul className="piliers">{PILIERS.map(([t, d]) => <li key={t}><b>{t}</b><span>{d}</span></li>)}</ul>
          </Col>
        </Row>
        <div className="monde">
          <h3>La cybersécurité dans le monde</h3>
          <p className="monde-intro">Une attaque ne s’arrête pas aux frontières : une faille découverte à l’autre bout du monde peut toucher une entreprise marocaine le jour même. Partout, les organisations cherchent des personnes qui savent défendre. C’est ce que CYGNOS aide à apprendre.</p>
          <ul className="faits">{FAITS.map(([chiffre, texte]) => <li key={chiffre}><b>{chiffre}</b><span>{texte}</span></li>)}</ul>
          <p className="monde-sources">Sources :{' '}
            {SOURCES.map(([nom, url], i) => <span key={url}>{i > 0 && ' · '}<a href={url} target="_blank" rel="noopener noreferrer">{nom}</a></span>)}
          </p>
        </div>
        <div className="charte">
          <span className="puce-isga"><Image src="/images/isga.jpg" alt="Logo ISGA" width={300} height={176} /></span>
          <div>
            <h3>Un club de l’ISGA</h3>
            <p>CYGNOS est porté par des étudiants de l’Institut supérieur d’ingénierie et des affaires. Notre charte est simple : on ne teste que ce qu’on est autorisé à tester, et on partage ce qu’on apprend.</p>
          </div>
        </div>
      </Container>
    </section>
  );
}

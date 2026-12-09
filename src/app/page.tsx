import BarreNavigation from '@/components/Navbar';
import Heros from '@/components/Heros';
import APropos from '@/components/APropos';
import Domaines from '@/components/Domaines';
import Actualites from '@/components/Actualites';
import Evenements from '@/components/Evenements';
import Quiz from '@/components/Quiz';
import Arene from '@/components/Arene';
import Ressources from '@/components/Ressources';
import CyberLab from '@/components/CyberLab';
import Equipe from '@/components/Equipe';
import Candidature from '@/components/JoinForm';
import PiedDePage from '@/components/Footer';
import Inclinaison from '@/components/Inclinaison';
import CompteurVisite from '@/components/CompteurVisite';
import { SITE_URL } from '@/lib/data';
import { listerQuestionsFaq, listerActualites, listerEquipe, listerEvenements, listerRessources } from '@/lib/db';

export const dynamic = 'force-dynamic'; // événements, actualités, défis, ressources et équipe viennent de la base de données

// Données structurées pour les moteurs de recherche : le club, l'école et un membre du bureau.
const DONNEES_STRUCTUREES = {
  '@context': 'https://schema.org',
  '@type': 'Organization',
  name: 'CYGNOS',
  alternateName: 'CYGNOS – Club de cybersécurité de l’ISGA',
  url: SITE_URL,
  logo: `${SITE_URL}/images/cygnos-bouclier.png`,
  description: 'Club de cybersécurité de l’Institut supérieur d’ingénierie et des affaires (ISGA).',
  parentOrganization: { '@type': 'CollegeOrUniversity', name: 'ISGA – Institut supérieur d’ingénierie et des affaires' },
  member: [{ '@type': 'Person', name: 'Saad Kardad', jobTitle: 'Designer, membre du bureau de CYGNOS', url: SITE_URL }]
};

export default function Accueil() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(DONNEES_STRUCTUREES) }} />
      <CompteurVisite />
      <BarreNavigation />
      <main id="contenu">
        <Heros />
        <APropos />
        <Domaines />
        <Actualites actualites={listerActualites(true, 6)} />
        <Evenements evenements={listerEvenements()} />
        <Arene />
        <Quiz />
        <Ressources ressources={listerRessources()} />
        <CyberLab />
        <Equipe equipe={listerEquipe()} />
        <Candidature questions={listerQuestionsFaq()} />
      </main>
      <PiedDePage />
      <Inclinaison />
    </>
  );
}

import BarreNavigation from '@/components/Navbar';
import Heros from '@/components/Heros';
import APropos from '@/components/APropos';
import Domaines from '@/components/Domaines';
import Actualites from '@/components/Actualites';
import Evenements from '@/components/Evenements';
import Faq from '@/components/Faq';
import Quiz from '@/components/Quiz';
import Sondage from '@/components/Sondage';
import Arene from '@/components/Arene';
import Ressources from '@/components/Ressources';
import Contact from '@/components/Contact';
import CyberLab from '@/components/CyberLab';
import Equipe from '@/components/Equipe';
import Candidature from '@/components/JoinForm';
import PiedDePage from '@/components/Footer';
import Inclinaison from '@/components/Inclinaison';
import { SITE_URL } from '@/lib/data';
import { cookies } from 'next/headers';
import { choixDuVotant, listerQuestionsFaq, listerActualites, listerEquipe, listerEvenements, listerOptionsSondage, listerRessources } from '@/lib/db';
import { cleDonneesOk, empreinteCle } from '@/lib/chiffrement';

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

export default async function Accueil() {
  // Sondage : le public ne voit que les thèmes (jamais les résultats) et, s'il a déjà voté, ses propres choix.
  const themes = listerOptionsSondage(true).map(({ id, libelle }) => ({ id, libelle }));
  const jeton = (await cookies()).get('cygnos_votant')?.value ?? '';
  const mesChoix = themes.length && /^[0-9a-f]{32}$/.test(jeton) && cleDonneesOk() ? choixDuVotant(empreinteCle('sondage', jeton)) : [];
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(DONNEES_STRUCTUREES) }} />
      <BarreNavigation />
      <main id="contenu">
        <Heros />
        <APropos />
        <Domaines />
        <Actualites actualites={listerActualites(true, 6)} />
        <Evenements evenements={listerEvenements()} />
        <Sondage themes={themes} mesChoix={mesChoix} />
        <Arene />
        <Quiz />
        <Ressources ressources={listerRessources()} />
        <CyberLab />
        <Equipe equipe={listerEquipe()} />
        <Faq questions={listerQuestionsFaq()} />
        <Candidature />
        <Contact />
      </main>
      <PiedDePage />
      <Inclinaison />
    </>
  );
}

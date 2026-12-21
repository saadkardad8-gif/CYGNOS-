import BarreNavigation from '@/components/Navbar';
import Heros from '@/components/Heros';
import SectionTerminal from '@/components/SectionTerminal';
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
import AstuceDuJour from '@/components/AstuceDuJour';
import PiedDePage from '@/components/Footer';
import Inclinaison from '@/components/Inclinaison';
import CompteurVisite from '@/components/CompteurVisite';
import BandeauAnnonce from '@/components/BandeauAnnonce';
import ChargementLoup from '@/components/ChargementLoup';
import RechercheRapide from '@/components/RechercheRapide';
import { SITE_URL } from '@/lib/data';
import { synchroniserDepuisPhp } from '@/lib/sync-php';
import { listerQuestionsFaq, listerActualites, listerEquipe, listerEvenements, listerRessources, lireAnnonce } from '@/lib/db';

export const dynamic = 'force-dynamic'; // événements, actualités, défis, ressources et équipe viennent de la base de données

// Données structurées pour les moteurs de recherche : le club, l'école et un membre du bureau.
const DONNEES_STRUCTUREES = {
  '@context': 'https://schema.org',
  '@type': 'Organization',
  name: 'CYGNOS',
  alternateName: 'CYGNOS – Club de cybersécurité de l’ISGA',
  url: SITE_URL,
  logo: `${SITE_URL}/images/cygnos-loup-logo.png`,
  description: 'Club de cybersécurité de l’Institut supérieur d’ingénierie et des affaires (ISGA).',
  parentOrganization: { '@type': 'CollegeOrUniversity', name: 'ISGA – Institut supérieur d’ingénierie et des affaires' },
  member: [{ '@type': 'Person', name: 'Saad Kardad', jobTitle: 'Designer, membre du bureau de CYGNOS', url: SITE_URL }]
};

export default async function Accueil() {
  await synchroniserDepuisPhp(); // événements, actualités et ressources du site PHP (au plus toutes les 5 min, 3 s maximum)
  // Le terminal ne reçoit que des informations déjà publiques sur le site (jamais d'e-mail ni de présentation).
  const equipe = listerEquipe().map(m => ({ nom: m.nom, role: m.role }));
  const evenements = listerEvenements().map(e => ({ titre: e.titre, type: e.type, date: e.date, lieu: e.lieu }));
  const ressources = listerRessources();
  const tousEvenements = listerEvenements();
  const actusPubliees = listerActualites(true, 6);
  const annonce = lireAnnonce();
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(DONNEES_STRUCTUREES) }} />
      <ChargementLoup />
      <CompteurVisite />
      <BarreNavigation />
      {annonce.actif && annonce.texte && <BandeauAnnonce texte={annonce.texte} lien={annonce.lien} modifieLe={annonce.modifieLe} />}
      <main id="contenu">
        <Heros />
        <SectionTerminal equipe={equipe} evenements={evenements} nbRessources={ressources.length} />
        <APropos />
        <Domaines />
        <Actualites actualites={actusPubliees} />
        <Evenements evenements={tousEvenements} />
        <Arene />
        <Quiz />
        <Ressources ressources={ressources} />
        <CyberLab />
        <AstuceDuJour />
        <Equipe equipe={listerEquipe()} />
        <Candidature questions={listerQuestionsFaq()} />
      </main>
      <PiedDePage />
      <Inclinaison />
      <RechercheRapide accueil evenements={tousEvenements.map(e => ({ titre: e.titre, date: e.date, type: e.type }))} actualites={actusPubliees.map(a => ({ titre: a.titre }))} ressources={ressources.map(r => ({ titre: r.titre, categorie: r.categorie }))} />
    </>
  );
}

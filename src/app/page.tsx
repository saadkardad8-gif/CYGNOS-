import BarreNavigation from '@/components/Navbar';
import Heros from '@/components/Heros';
import APropos from '@/components/APropos';
import Domaines from '@/components/Domaines';
import Actualites from '@/components/Actualites';
import Evenements from '@/components/Evenements';
import Arene from '@/components/Arene';
import DefisCtf from '@/components/DefisCtf';
import Ressources from '@/components/Ressources';
import Contact from '@/components/Contact';
import CyberLab from '@/components/CyberLab';
import Equipe from '@/components/Equipe';
import Candidature from '@/components/JoinForm';
import PiedDePage from '@/components/Footer';
import Inclinaison from '@/components/Inclinaison';
import { classement, listerActualites, listerDefis, listerEquipe, listerEvenements, listerRessources } from '@/lib/db';

export const dynamic = 'force-dynamic'; // événements, actualités, défis, ressources et équipe viennent de la base de données

export default function Accueil() {
  return (
    <>
      <BarreNavigation />
      <main id="contenu">
        <Heros />
        <APropos />
        <Domaines />
        <Actualites actualites={listerActualites(true, 6)} />
        <Evenements evenements={listerEvenements()} />
        <Arene />
        <DefisCtf defis={listerDefis(true)} classement={classement(10)} />
        <Ressources ressources={listerRessources()} />
        <CyberLab />
        <Equipe equipe={listerEquipe()} />
        <Candidature />
        <Contact />
      </main>
      <PiedDePage />
      <Inclinaison />
    </>
  );
}

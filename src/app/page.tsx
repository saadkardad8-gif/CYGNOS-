import BarreNavigation from '@/components/Navbar';
import Heros from '@/components/Heros';
import APropos from '@/components/APropos';
import Domaines from '@/components/Domaines';
import Evenements from '@/components/Evenements';
import Arene from '@/components/Arene';
import CyberLab from '@/components/CyberLab';
import Equipe from '@/components/Equipe';
import Candidature from '@/components/JoinForm';
import PiedDePage from '@/components/Footer';
import Inclinaison from '@/components/Inclinaison';
import { listerEquipe, listerEvenements } from '@/lib/db';

export const dynamic = 'force-dynamic'; // événements et équipe viennent de la base de données

export default function Accueil() {
  return (
    <>
      <BarreNavigation />
      <main id="contenu">
        <Heros />
        <APropos />
        <Domaines />
        <Evenements evenements={listerEvenements()} />
        <Arene />
        <CyberLab />
        <Equipe equipe={listerEquipe()} />
        <Candidature />
      </main>
      <PiedDePage />
      <Inclinaison />
    </>
  );
}

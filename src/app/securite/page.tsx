import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = {
  title: 'Sécurité et signalement d’une faille – CYGNOS',
  description: 'Comment CYGNOS protège ce site et comment nous signaler une faille de sécurité de façon responsable.',
  alternates: { canonical: '/securite' }
};

export default function PageSecurite() {
  return (
    <main id="contenu" className="bo-log">
      <div className="carte" style={{ maxWidth: 760 }}>
        <h1>Sécurité du site</h1>
        <p>CYGNOS est un club de cybersécurité : nous voulons que ce site soit un exemple. Il est protégé par des connexions limitées en nombre d’essais, des sessions sécurisées, un journal des accès et des alertes de connexion. Les membres du club le soumettent régulièrement à des tests d’intrusion encadrés.</p>

        <h2 className="h3 mt-4">Vous avez trouvé une faille ?</h2>
        <p>Merci de nous la signaler de façon responsable, par le <Link href="/#contact">formulaire de contact</Link> (sujet « Sécurité »). Indiquez la page concernée et la manière de reproduire le problème. Nous répondons dès que possible et nous corrigeons avant toute publication.</p>

        <h2 className="h3 mt-4">Règles à respecter</h2>
        <ul>
          <li>Ne consultez, ne modifiez et ne supprimez pas les données des autres personnes.</li>
          <li>N’essayez pas de saturer le site ni de deviner des mots de passe en masse.</li>
          <li>Ne partagez pas la faille avant que nous l’ayons corrigée.</li>
          <li>N’envoyez aucune donnée personnelle dans votre signalement.</li>
        </ul>
        <p className="text-brume">Merci de nous aider à garder le site sûr pour les membres du club.</p>

        <Link className="btn btn-primary btn-facette" href="/">Retour à l’accueil</Link>
      </div>
    </main>
  );
}

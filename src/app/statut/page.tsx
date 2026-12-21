import Image from 'next/image';
import Link from 'next/link';
import type { Metadata } from 'next';
import { listerActualites, listerEquipe, listerEvenements, listerRessources } from '@/lib/db';
import { synchroniserDepuisPhp } from '@/lib/sync-php';
import { evenementsAVenir } from '@/lib/prochain';
import { HORAIRES_LAB, formatHeure } from '@/lib/data';
import CompteARebours from '@/components/CompteARebours';
import StatutLab from '@/components/StatutLab';
import BoutonTheme from '@/components/BoutonTheme';
import BoutonRecherche from '@/components/BoutonRecherche';
import RechercheRapide from '@/components/RechercheRapide';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = {
  title: 'Statut du club – CYGNOS',
  description: 'Prochain événement, chiffres du club, horaires du Cyber Lab et dernières nouvelles de CYGNOS.',
  alternates: { canonical: '/statut' }
};

const dateFr = (iso: string, long = true) => { const d = new Date(iso.length === 10 ? iso + 'T00:00:00Z' : iso); return isNaN(d.getTime()) ? '' : d.toLocaleDateString('fr-FR', { weekday: long ? 'long' : undefined, day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }); };
const JOURS = ['Dimanche', 'Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi'];

export default async function Statut() {
  await synchroniserDepuisPhp();
  const evenements = listerEvenements();
  const aVenir = evenementsAVenir(evenements);
  const prochain = aVenir[0];
  const actualites = listerActualites(true, 50);
  const equipe = listerEquipe();
  const ressources = listerRessources();
  const restantes = prochain ? Math.max(0, prochain.places - prochain.inscrits) : 0;
  const chiffres: [number, string][] = [[equipe.length, 'membres du bureau'], [aVenir.length, aVenir.length > 1 ? 'événements à venir' : 'événement à venir'], [actualites.length, actualites.length > 1 ? 'actualités publiées' : 'actualité publiée'], [ressources.length, ressources.length > 1 ? 'ressources pour apprendre' : 'ressource pour apprendre']];
  return (
    <>
      <header className="statut-haut">
        <Link href="/" className="marque" aria-label="CYGNOS – retour au site">
          <span className="marque-loup"><Image src="/images/cygnos-loup-logo.webp" alt="" width={300} height={292} priority /></span><span>CYGNOS</span>
        </Link>
        <div className="d-flex align-items-center gap-2"><BoutonRecherche /><BoutonTheme /><Link href="/" className="btn btn-ligne btn-sm">Retour au site</Link></div>
      </header>
      <main id="contenu" className="page-statut">
        <h1>Statut du club</h1>
        <p className="statut-chapo">L’essentiel en un coup d’œil : le prochain rendez-vous, les chiffres du club et les dernières nouvelles. Mis à jour à chaque visite.</p>

        <section className="statut-carte statut-prochain" aria-labelledby="st-prochain">
          <h2 id="st-prochain">Prochain événement</h2>
          {prochain ? (
            <>
              <h3>{prochain.titre}</h3>
              <p className="statut-meta"><span className="tag">{prochain.type}</span> {dateFr(prochain.date)}{prochain.lieu ? ` · ${prochain.lieu}` : ''}</p>
              <CompteARebours date={prochain.date} />
              {prochain.description && <p>{prochain.description}</p>}
              {prochain.places > 0 && <p className="statut-places">{restantes > 0 ? `${restantes} place${restantes > 1 ? 's' : ''} restante${restantes > 1 ? 's' : ''} sur ${prochain.places}` : `Complet${prochain.attente ? ` · ${prochain.attente} en attente` : ''}`}</p>}
              <div className="d-flex gap-2 flex-wrap">
                <Link className="btn btn-primary btn-facette btn-sm" href="/#evenements">{prochain.places > 0 ? 'Je participe' : 'Voir le programme'}</Link>
                <a className="btn btn-ligne btn-sm" href={`/api/evenements/${prochain.id}/calendrier`} download="cygnos-evenement.ics">Ajouter à mon calendrier</a>
              </div>
            </>
          ) : <p className="vide">Aucun événement daté n’est programmé pour le moment. Rejoignez le club pour être prévenu du prochain.</p>}
        </section>

        <section className="statut-chiffres" aria-label="Chiffres du club">
          {chiffres.map(([n, nom]) => <div className="statut-chiffre" key={nom}><b>{n}</b><span>{nom}</span></div>)}
        </section>

        <div className="statut-grille">
          <section className="statut-carte" aria-labelledby="st-lab">
            <h2 id="st-lab">Cyber Lab</h2>
            <StatutLab />
            <dl className="statut-horaires">
              {[1, 2, 3, 4, 5, 6, 0].map(j => { const h = HORAIRES_LAB[j]; return <div key={j}><dt>{JOURS[j]}</dt><dd>{h ? `${formatHeure(h[0])} – ${formatHeure(h[1])}` : 'Fermé'}</dd></div>; })}
            </dl>
          </section>
          <section className="statut-carte" aria-labelledby="st-actus">
            <h2 id="st-actus">Dernières nouvelles</h2>
            {actualites.length ? (
              <ul className="statut-actus">
                {actualites.slice(0, 3).map(a => <li key={a.id}><time dateTime={a.creeLe.slice(0, 10)}>{dateFr(a.creeLe, false)}</time><b>{a.titre}</b><span>{a.contenu.length > 140 ? a.contenu.slice(0, 140).trimEnd() + '…' : a.contenu}</span></li>)}
              </ul>
            ) : <p className="vide">Aucune actualité pour le moment.</p>}
            <Link href="/#actualites" className="statut-lien">Toutes les actualités</Link>
          </section>
        </div>

        {aVenir.length > 1 && (
          <section className="statut-carte" aria-labelledby="st-suite">
            <h2 id="st-suite">Ensuite au programme</h2>
            <ul className="statut-suite">
              {aVenir.slice(1, 5).map(e => <li key={e.id}><time dateTime={e.date}>{dateFr(e.date, false)}</time><b>{e.titre}</b><span className="tag">{e.type}</span></li>)}
            </ul>
          </section>
        )}
      </main>
      <RechercheRapide accueil={false} evenements={evenements.map(e => ({ titre: e.titre, date: e.date, type: e.type }))} actualites={actualites.map(a => ({ titre: a.titre }))} ressources={ressources.map(r => ({ titre: r.titre, categorie: r.categorie }))} />
    </>
  );
}

import type { Metadata } from 'next';
import Link from 'next/link';
import ActionNewsletter from '@/components/ActionNewsletter';
import { statutAbonne } from '@/lib/db';
import { jetonValide } from '@/lib/newsletter';

export const metadata: Metadata = { title: 'Newsletter – CYGNOS', robots: { index: false, follow: false } };
export const dynamic = 'force-dynamic';

const un = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? '';

/** Page ouverte depuis le lien d'un e-mail : elle montre ce qui va se passer et attend un clic. */
export default async function PageNewsletter({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const p = await searchParams;
  const a = un(p.a), i = un(p.i), j = un(p.j);
  const valide = jetonValide(a, i, j);
  let titre = 'Lien non valide', texte = 'Ce lien n’est pas valide ou a été coupé. Pour vous inscrire, utilisez le formulaire en bas de la page d’accueil.', bouton = false;
  if (valide && a === 'confirmer') {
    const s = statutAbonne(i);
    if (s === 'en_attente') { titre = 'Confirmer votre inscription'; texte = 'Un dernier clic pour recevoir les prochaines activités et actualités du club CYGNOS par e-mail.'; bouton = true; }
    else if (s === 'actif') { titre = 'Inscription confirmée'; texte = 'Votre inscription est déjà confirmée. Vous n’avez rien à faire.'; }
    else { titre = 'Lien expiré'; texte = 'Cette inscription n’a pas été confirmée à temps et a été effacée. Vous pouvez vous inscrire de nouveau depuis la page d’accueil.'; }
  } else if (valide && a === 'desinscrire') {
    if (statutAbonne(i)) { titre = 'Se désinscrire'; texte = 'Vous ne recevrez plus les actualités du club. Votre adresse sera supprimée de notre liste.'; bouton = true; }
    else { titre = 'Déjà désinscrit(e)'; texte = 'Cette adresse ne figure plus dans la liste de la newsletter.'; }
  }
  return (
    <main id="contenu" className="bo-log">
      <div className="carte">
        <h1>{titre}</h1>
        <p>{texte}</p>
        {bouton && <ActionNewsletter action={a as 'confirmer' | 'desinscrire'} id={i} j={j} />}
        <p className="mt-4 mb-0"><Link href="/">Retour au site</Link></p>
      </div>
    </main>
  );
}

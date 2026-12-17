import { SITE_URL, WHATSAPP_CLUB } from '@/lib/data';

const court = (t: string, n: number) => (t.length > n ? `${t.slice(0, n - 1).trimEnd()}…` : t);

/** Deux liens WhatsApp : partager l'élément à un contact, ou écrire au club (numéro du webmaster) à son sujet.
 *  Ce sont de simples liens : rien n'est envoyé tant que la personne n'appuie pas sur « Envoyer » dans WhatsApp. */
export default function PartageWhatsApp({ titre, resume, ancre, genre }: { titre: string; resume?: string; ancre: string; genre: 'actualité' | 'événement' }) {
  const lien = `${SITE_URL}/#${ancre}`;
  const partage = `CYGNOS, club de cybersécurité de l’ISGA\n${genre === 'événement' ? 'Événement' : 'Actualité'} : ${titre}${resume ? `\n${court(resume, 140)}` : ''}\n${lien}`;
  const ecrire = `Bonjour CYGNOS, j’ai une question sur ${genre === 'événement' ? 'l’événement' : 'l’actualité'} « ${titre} ».`;
  return (
    <div className="partage-wa" role="group" aria-label={`WhatsApp : ${titre}`}>
      <a href={`https://wa.me/?text=${encodeURIComponent(partage)}`} target="_blank" rel="noopener noreferrer">Partager sur WhatsApp</a>
      <a href={`https://wa.me/${WHATSAPP_CLUB}?text=${encodeURIComponent(ecrire)}`} target="_blank" rel="noopener noreferrer">Écrire au club</a>
    </div>
  );
}

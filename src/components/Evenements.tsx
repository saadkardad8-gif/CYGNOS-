'use client';

import AppMobile from './AppMobile';
import { useState } from 'react';
import { Container } from 'react-bootstrap';
import type { EvenementListe } from '@/lib/db';
import { aujourdhuiMaroc } from '@/lib/dates';
import { appel } from '@/lib/client';
import { MODE_PAGES } from '@/lib/pages';
import { WHATSAPP_CLUB } from '@/lib/data';
import PartageWhatsApp from './PartageWhatsApp';
import CompteARebours from './CompteARebours';
import { evenementsAVenir } from '@/lib/prochain';

/** « Aujourd'hui », « Demain », « Dans 5 jours » ou « Terminé », d'après la date du jour au Maroc. */
const decompte = (iso: string, aujourdhui: string) => {
  const n = Math.round((Date.parse(iso + 'T00:00:00Z') - Date.parse(aujourdhui + 'T00:00:00Z')) / 86400000);
  if (isNaN(n)) return '';
  if (n < 0) return 'Terminé';
  if (n === 0) return 'Aujourd’hui';
  if (n === 1) return 'Demain';
  return `Dans ${n} jours`;
};

const dateFr = (iso: string) => {
  const d = new Date(iso + 'T00:00:00Z');
  return isNaN(d.getTime()) ? '' : d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
};

/** « Je participe » : formulaire d'inscription déroulant sous l'événement. Les places restantes viennent du serveur ; le serveur recompte à l'envoi. */
function Inscription({ e }: { e: EvenementListe }) {
  const [ouvert, setOuvert] = useState(false);
  const [nom, setNom] = useState('');
  const [email, setEmail] = useState('');
  const [consent, setConsent] = useState(false);
  const [piege, setPiege] = useState('');
  const [erreurs, setErreurs] = useState<Record<string, string>>({});
  const [message, setMessage] = useState('');
  const [envoi, setEnvoi] = useState(false);
  const [fait, setFait] = useState(false);
  const [complet, setComplet] = useState(false);
  const [attente, setAttente] = useState(false);   // inscription reçue sur la liste d'attente (événement complet)

  const restantes = Math.max(0, e.places - e.inscrits - (fait && !attente ? 1 : 0));
  const plein = complet || restantes === 0;

  const envoyer = async (ev: React.FormEvent) => {
    ev.preventDefault();
    setMessage(''); setErreurs({}); setEnvoi(true);
    const r = await appel(`/api/evenements/${e.id}/inscription`, 'POST', { nom, email, consent, site: piege });
    setEnvoi(false);
    if (r.ok) { setAttente(!!(r.data as { attente?: boolean }).attente); setFait(true); return; }
    if (r.data.erreurs) { setErreurs(r.data.erreurs); document.getElementById(`ins-${e.id}-${r.data.erreurs.nom ? 'nom' : r.data.erreurs.email ? 'email' : 'consent'}`)?.focus(); return; }
    if ((r.data as { complet?: boolean }).complet) setComplet(true);
    setMessage(r.data.erreur ?? 'Une erreur est survenue. Réessayez dans un instant.');
  };

  if (fait && attente) return <p className="evt-ins-ok" role="status">Vous êtes sur la liste d’attente, {nom.trim().split(/\s+/)[0]}. Si une place se libère, vous serez inscrit(e) automatiquement et le club pourra vous écrire à l’adresse indiquée.</p>;
  if (fait) return <p className="evt-ins-ok" role="status">C’est noté, {nom.trim().split(/\s+/)[0]} : votre place est réservée. {e.date ? 'Rendez-vous le ' + dateFr(e.date) + '.' : 'La date vous sera communiquée.'} Un empêchement ? Écrivez-nous via le formulaire de contact.</p>;
  return (
    <div className="evt-ins">
      <p className="evt-places">{plein ? `Complet${e.attente ? ` · ${e.attente} en attente` : ''}` : `${restantes} place${restantes > 1 ? 's' : ''} restante${restantes > 1 ? 's' : ''} sur ${e.places}`}</p>
      {!ouvert && <button type="button" className="btn btn-primary btn-facette btn-sm" aria-expanded="false" aria-controls={`ins-${e.id}`} onClick={() => setOuvert(true)}>{plein ? 'Rejoindre la liste d’attente' : 'Je participe'}</button>}
      {ouvert && (
        <form id={`ins-${e.id}`} noValidate onSubmit={envoyer} className="evt-ins-form">
          <div>
            <label htmlFor={`ins-${e.id}-nom`}>Nom complet</label>
            <input id={`ins-${e.id}-nom`} className={`form-control${erreurs.nom ? ' is-invalid' : ''}`} autoComplete="name" maxLength={80} value={nom} onChange={x => setNom(x.target.value)} aria-invalid={!!erreurs.nom} />
            {erreurs.nom && <div className="evt-ins-err">{erreurs.nom}</div>}
          </div>
          <div>
            <label htmlFor={`ins-${e.id}-email`}>Adresse e-mail</label>
            <input id={`ins-${e.id}-email`} type="email" inputMode="email" className={`form-control${erreurs.email ? ' is-invalid' : ''}`} autoComplete="email" maxLength={120} value={email} onChange={x => setEmail(x.target.value)} aria-invalid={!!erreurs.email} />
            {erreurs.email && <div className="evt-ins-err">{erreurs.email}</div>}
          </div>
          <label className={`case${erreurs.consent ? ' invalide' : ''}`}>
            <input type="checkbox" id={`ins-${e.id}-consent`} checked={consent} onChange={x => setConsent(x.target.checked)} />
            <span>J’accepte que le club CYGNOS garde mon nom et mon e-mail pour organiser cet événement. Ils sont effacés peu après.</span>
          </label>
          {erreurs.consent && <div className="evt-ins-err">{erreurs.consent}</div>}
          <div className="piege" aria-hidden="true"><label htmlFor={`ins-${e.id}-site`}>Ne pas remplir ce champ</label><input id={`ins-${e.id}-site`} type="text" tabIndex={-1} autoComplete="off" value={piege} onChange={x => setPiege(x.target.value)} /></div>
          {message && <div className="evt-ins-err" role="alert">{message}</div>}
          <div className="d-flex gap-2 flex-wrap">
            <button type="submit" className="btn btn-primary btn-facette btn-sm" disabled={envoi}>{envoi ? 'Envoi…' : plein ? 'Rejoindre la liste d’attente' : 'Réserver ma place'}</button>
            <button type="button" className="btn btn-ligne btn-sm" onClick={() => setOuvert(false)}>Annuler</button>
          </div>
        </form>
      )}
    </div>
  );
}

/** Version GitHub Pages : pas de serveur pour garder les inscriptions, on renvoie vers WhatsApp avec un message prêt à envoyer. */
const InscriptionWhatsApp = ({ e }: { e: EvenementListe }) => (
  <div className="evt-ins">
    <a className="btn btn-primary btn-facette btn-sm" target="_blank" rel="noopener noreferrer"
      href={`https://wa.me/${WHATSAPP_CLUB}?text=${encodeURIComponent(`Bonjour, je souhaite participer à l’événement « ${e.titre} »${e.date ? ' du ' + dateFr(e.date) : ''}.`)}`}>Je participe (par WhatsApp)</a>
  </div>
);

/** Fichier .ics fabriqué dans le navigateur (version GitHub Pages : pas de serveur pour le générer). */
const icsDonnees = (e: EvenementListe) => {
  const t = (x: string) => x.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n|\r/g, '\\n');
  const debut = e.date.replace(/-/g, '');
  const fin = new Date(new Date(`${e.date}T00:00:00Z`).getTime() + 86_400_000).toISOString().slice(0, 10).replace(/-/g, '');
  const l = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//CYGNOS//Evenements//FR', 'BEGIN:VEVENT', `UID:evenement-${e.id}@cygnos`, `DTSTAMP:${debut}T000000Z`, `DTSTART;VALUE=DATE:${debut}`, `DTEND;VALUE=DATE:${fin}`,
    `SUMMARY:${t('CYGNOS : ' + e.titre)}`, `DESCRIPTION:${t((e.description ? e.description + '\n\n' : '') + 'Club CYGNOS, ISGA.')}`, ...(e.lieu.trim() ? [`LOCATION:${t(e.lieu)}`] : []), 'END:VEVENT', 'END:VCALENDAR'];
  return 'data:text/calendar;charset=utf-8,' + encodeURIComponent(l.join('\r\n') + '\r\n');
};

export default function Evenements({ evenements }: { evenements: EvenementListe[] }) {
  const [filtre, setFiltre] = useState('Tous');
  const aujourdhui = aujourdhuiMaroc();
  const prochain = evenementsAVenir(evenements, aujourdhui)[0];
  const types = Array.from(new Set(evenements.map(e => e.type)));
  const visibles = filtre === 'Tous' ? evenements : evenements.filter(e => e.type === filtre);
  return (
    <section className="sec" id="evenements" data-section="evenements" aria-labelledby="t-evts">
      <Container>
        <div className="tete">
          <h2 className="h2" id="t-evts">Au programme</h2>
          <p className="chapo">Ateliers, conférences et compétitions ouverts aux membres du club.</p>
          {!MODE_PAGES && <AppMobile />}
        </div>
        {prochain && <div className="evt-prochain"><div><small>Prochain rendez-vous</small><b>{prochain.titre}</b><span>{dateFr(prochain.date)}{prochain.lieu ? ` · ${prochain.lieu}` : ''}</span></div><CompteARebours date={prochain.date} compact />{!MODE_PAGES && <a className="statut-lien" href="/statut">Statut du club</a>}</div>}
        {types.length > 0 && <div className="evt-filtres" role="group" aria-label="Filtrer les événements par type">
          {['Tous', ...types].map(type => <button key={type} type="button" className={`tag evt-filtre${filtre === type ? ' actif' : ''}`} aria-pressed={filtre === type} onClick={() => setFiltre(type)}>{type}</button>)}
        </div>}
        <ul className="evts" aria-live="polite">
          {visibles.length ? visibles.map(e => {
            const d = e.date ? dateFr(e.date) : '';
            const inscriptionsOuvertes = e.places > 0 && !(e.date && e.date < aujourdhui);
            return (
              <li className="evt" key={e.id}>
                <div className={`evt-date${d ? '' : ' tbd'}`}>{d || 'Date à confirmer'}{e.date && <em className={`evt-decompte${e.date < aujourdhui ? ' passe' : ''}`}>{decompte(e.date, aujourdhui)}</em>}{e.lieu && <small>{e.lieu}</small>}</div>
                <div><h3>{e.titre}</h3>{e.description && <p>{e.description}</p>}{e.date && <a className="evt-ics" href={MODE_PAGES && /^\d{4}-\d{2}-\d{2}$/.test(e.date) ? icsDonnees(e) : `/api/evenements/${e.id}/calendrier`} download="cygnos-evenement.ics">Ajouter à mon calendrier (.ics)</a>}{inscriptionsOuvertes && (MODE_PAGES ? <InscriptionWhatsApp e={e} /> : <Inscription e={e} />)}<PartageWhatsApp titre={e.titre} resume={e.description} ancre="evenements" genre="événement" /></div>
                <span className="tag">{e.type}</span>
              </li>
            );
          }) : <li className="vide">Aucun événement n’est programmé pour le moment. Revenez bientôt ou rejoignez le club pour être prévenu.</li>}
        </ul>
      </Container>
    </section>
  );
}

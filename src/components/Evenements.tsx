'use client';

import AppMobile from './AppMobile';
import { useState } from 'react';
import { Container } from 'react-bootstrap';
import type { EvenementListe } from '@/lib/db';
import { aujourdhuiMaroc } from '@/lib/dates';
import { MODE_PAGES } from '@/lib/pages';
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
            return (
              <li className="evt" key={e.id}>
                <div className={`evt-date${d ? '' : ' tbd'}`}>{d || 'Date à confirmer'}{e.date && <em className={`evt-decompte${e.date < aujourdhui ? ' passe' : ''}`}>{decompte(e.date, aujourdhui)}</em>}{e.lieu && <small>{e.lieu}</small>}</div>
                <div><h3>{e.titre}</h3>{e.description && <p>{e.description}</p>}{e.date && <a className="evt-ics" href={MODE_PAGES && /^\d{4}-\d{2}-\d{2}$/.test(e.date) ? icsDonnees(e) : `/api/evenements/${e.id}/calendrier`} download="cygnos-evenement.ics">Ajouter à mon calendrier (.ics)</a>}<PartageWhatsApp titre={e.titre} resume={e.description} ancre="evenements" genre="événement" /></div>
                <span className="tag">{e.type}</span>
              </li>
            );
          }) : <li className="vide">Aucun événement n’est programmé pour le moment. Revenez bientôt ou rejoignez le club pour être prévenu.</li>}
        </ul>
      </Container>
    </section>
  );
}

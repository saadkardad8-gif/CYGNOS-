'use client';
import { useEffect, useState } from 'react';
import { FUSEAU_LAB, HORAIRES_LAB, formatHeure } from '@/lib/data';

const JOURS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
const SEMAINE: Record<string, number> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
const h = formatHeure;

/** Heure actuelle au Maroc, quel que soit le fuseau du visiteur. */
function maintenant() {
  const p = new Intl.DateTimeFormat('en-US', { timeZone: FUSEAU_LAB, weekday: 'short', hour: 'numeric', minute: 'numeric', hourCycle: 'h23' }).formatToParts(new Date());
  const get = (t: string) => p.find(x => x.type === t)?.value ?? '0';
  return { jour: SEMAINE[get('weekday')] ?? 0, heure: Number(get('hour')) + Number(get('minute')) / 60 };
}

function calculer(): { ouvert: boolean; texte: string } {
  const { jour, heure } = maintenant();
  const auj = HORAIRES_LAB[jour];
  if (auj && heure >= auj[0] && heure < auj[1]) return { ouvert: true, texte: `Cyber Lab ouvert · jusqu’à ${h(auj[1])}` };
  if (auj && heure < auj[0]) return { ouvert: false, texte: `Cyber Lab fermé · ouvre aujourd’hui à ${h(auj[0])}` };
  for (let d = 1; d <= 7; d++) {
    const idx = (jour + d) % 7, ouv = HORAIRES_LAB[idx];
    if (ouv) return { ouvert: false, texte: `Cyber Lab fermé · rouvre ${d === 1 ? 'demain' : JOURS[idx]} à ${h(ouv[0])}` };
  }
  return { ouvert: false, texte: 'Cyber Lab fermé' };
}

/** Pastille « ouvert / fermé » du laboratoire, calculée d'après les horaires de data.ts (heure du Maroc). Mise à jour chaque minute. */
export default function StatutLab() {
  const [etat, setEtat] = useState<{ ouvert: boolean; texte: string } | null>(null);
  useEffect(() => {
    const maj = () => setEtat(calculer());
    maj();
    const t = setInterval(maj, 60000);
    return () => clearInterval(t);
  }, []);
  if (!etat) return <p className="statut-lab" aria-hidden="true">&nbsp;</p>;
  return <p className={`statut-lab ${etat.ouvert ? 'ouvert' : 'ferme'}`} role="status"><i aria-hidden="true" />{etat.texte}</p>;
}

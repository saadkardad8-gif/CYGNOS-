'use client';
import { useEffect, useState } from 'react';
import { debutEvenement } from '@/lib/prochain';

const deux = (n: number) => String(n).padStart(2, '0');

/** Compte à rebours en direct (jours, heures, minutes, secondes) jusqu'au début de la journée de l'événement, heure du Maroc. */
export default function CompteARebours({ date, compact = false }: { date: string; compact?: boolean }) {
  const [maintenant, setMaintenant] = useState<number | null>(null);
  useEffect(() => {
    setMaintenant(Date.now());
    const t = setInterval(() => setMaintenant(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  const cible = debutEvenement(date);
  if (maintenant === null || isNaN(cible)) return <div className={`compte${compact ? ' compact' : ''}`} aria-hidden="true">&nbsp;</div>;
  const reste = cible - maintenant;
  if (reste <= 0) return <p className={`compte-jour${compact ? ' compact' : ''}`} role="status">{maintenant < cible + 86_400_000 ? 'C’est aujourd’hui !' : 'Événement terminé'}</p>;
  const s = Math.floor(reste / 1000);
  const j = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
  const blocs: [string, number][] = [['jours', j], ['heures', h], ['minutes', m], ['secondes', sec]];
  return (
    <div className={`compte${compact ? ' compact' : ''}`} role="timer" aria-label={`Dans ${j} jours, ${h} heures et ${m} minutes`}>
      {blocs.map(([nom, v]) => <div key={nom} className="compte-bloc"><b>{nom === 'jours' ? v : deux(v)}</b><small>{nom}</small></div>)}
    </div>
  );
}

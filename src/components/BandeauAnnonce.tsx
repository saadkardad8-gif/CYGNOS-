'use client';
import { useEffect, useState } from 'react';

const CLE = 'cygnos-annonce-fermee';
const signature = (t: string, m: string) => `${m}|${t}`;

/** Bandeau d'annonce en haut de l'accueil. Un visiteur qui le ferme ne le revoit pas, sauf si le bureau change le texte. */
export default function BandeauAnnonce({ texte, lien, modifieLe }: { texte: string; lien: string; modifieLe: string }) {
  const [ferme, setFerme] = useState(false);
  useEffect(() => { try { if (localStorage.getItem(CLE) === signature(texte, modifieLe)) setFerme(true); } catch { /* stockage indisponible */ } }, [texte, modifieLe]);
  if (ferme) return null;
  const fermer = () => { setFerme(true); try { localStorage.setItem(CLE, signature(texte, modifieLe)); } catch { /* stockage indisponible */ } };
  const externe = /^https:/i.test(lien);
  return (
    <div className="bandeau-annonce" role="region" aria-label="Annonce du club">
      <span>{texte}</span>
      {lien && <a href={lien} {...(externe ? { target: '_blank', rel: 'noopener noreferrer' } : {})}>En savoir plus</a>}
      <button type="button" onClick={fermer} aria-label="Fermer l’annonce">×</button>
    </div>
  );
}

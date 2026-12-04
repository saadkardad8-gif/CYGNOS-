import { NextRequest } from 'next/server';
import { importerMembres } from '@/lib/db';
import { membreSchema } from '@/lib/validation';
import { exigerAdmin, journaliser, reponse } from '@/lib/api';

function separateurEntete(ligne: string) {
  let guillemet = false;
  let virgules = 0;
  let pointsVirgules = 0;
  for (let i = 0; i < ligne.length; i++) {
    if (ligne[i] === '"') {
      if (guillemet && ligne[i + 1] === '"') i++;
      else guillemet = !guillemet;
    } else if (!guillemet && ligne[i] === ',') virgules++;
    else if (!guillemet && ligne[i] === ';') pointsVirgules++;
  }
  return pointsVirgules > virgules ? ';' : ',';
}

function lireCsv(texte: string, separateur: string): string[][] {
  const lignes: string[][] = [];
  let ligne: string[] = [];
  let champ = '';
  let guillemet = false;
  for (let i = 0; i < texte.length; i++) {
    const c = texte[i];
    if (c === '"') {
      if (guillemet && texte[i + 1] === '"') { champ += '"'; i++; }
      else guillemet = !guillemet;
    } else if (c === separateur && !guillemet) {
      ligne.push(champ); champ = '';
    } else if ((c === '\n' || c === '\r') && !guillemet) {
      if (c === '\r' && texte[i + 1] === '\n') i++;
      ligne.push(champ); lignes.push(ligne); ligne = []; champ = '';
    } else champ += c;
  }
  if (guillemet) throw new Error('Le fichier contient un guillemet non fermé.');
  if (champ || ligne.length) { ligne.push(champ); lignes.push(ligne); }
  return lignes;
}

const normaliserEntete = (v: string) => v.trim().toLocaleLowerCase('fr').normalize('NFD').replace(/[\u0300-\u036f]/g, '');

export async function POST(req: NextRequest) {
  const refus = exigerAdmin(req, 'equipe'); if (refus) return refus;
  const longueur = Number(req.headers.get('content-length') || 0);
  if (longueur > 1_000_000) return reponse({ erreur: 'Le fichier CSV ne peut pas dépasser 1 Mo.' }, 413);
  const texte = (await req.text()).replace(/^\uFEFF/, '');
  if (texte.length > 1_000_000) return reponse({ erreur: 'Le fichier CSV ne peut pas dépasser 1 Mo.' }, 413);
  if (!texte.trim()) return reponse({ erreur: 'Le fichier CSV est vide.' }, 400);

  let lignes: string[][];
  try { lignes = lireCsv(texte, separateurEntete(texte.split(/\r?\n/, 1)[0])); }
  catch (e) { return reponse({ erreur: e instanceof Error ? e.message : 'Le fichier CSV est invalide.' }, 400); }
  const entetes = lignes.shift()?.map(normaliserEntete) ?? [];
  const colNom = entetes.findIndex(h => h === 'nom' || h === 'nom complet');
  const colRole = entetes.findIndex(h => h === 'role' || h === 'fonction');
  if (colNom < 0 || colRole < 0) return reponse({ erreur: 'Le CSV doit contenir les colonnes « nom » et « role ».' }, 400);
  if (lignes.length > 500) return reponse({ erreur: 'Le fichier ne peut pas contenir plus de 500 lignes.' }, 400);

  const membres: { nom: string; role: string }[] = [];
  const erreurs: string[] = [];
  lignes.forEach((ligne, index) => {
    if (ligne.every(v => !v.trim())) return;
    const resultat = membreSchema.safeParse({ nom: ligne[colNom] ?? '', role: ligne[colRole] ?? '' });
    if (!resultat.success || !resultat.data.nom) erreurs.push(`Ligne ${index + 2} : ${!resultat.success ? resultat.error.issues.map(i => i.message).join(' ') : 'Veuillez indiquer le nom du membre.'}`);
    else membres.push(resultat.data);
  });
  if (erreurs.length) return reponse({ erreur: 'Corrigez les erreurs du CSV avant de relancer l’import.', erreurs: erreurs.slice(0, 20) }, 400);
  if (!membres.length) return reponse({ erreur: 'Aucun membre valide à importer.' }, 400);

  const bilan = importerMembres(membres);
  journaliser(req, 'equipe_importee', `+${bilan.ajoutes}/~${bilan.actualises}`);
  return reponse(bilan, 201);
}

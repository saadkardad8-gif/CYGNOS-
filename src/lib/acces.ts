// Qui peut avoir un compte d'administration. Ce fichier n'est importé que par le serveur : les adresses ci-dessous
// ne doivent jamais être envoyées au navigateur.
import type { RoleAcces } from './roles';

const normaliser = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase();

/** Rôle d'accès prévu pour un membre du bureau, ou null s'il n'a pas droit à un compte : encadrant, président et chef d'équipe CTF selon leur fonction, le webmaster du site par son nom. */
export function roleAccesPourMembre(nom: string, fonction: string): RoleAcces | null {
  const f = normaliser(fonction);
  if (f === 'encadrant') return 'encadrant';
  if (f === 'president') return 'president';
  if (normaliser(nom) === 'saad kardad') return 'webmaster';
  if (f.includes('chef') && f.includes('ctf')) return 'chef_ctf';
  return null;
}
/** Le rôle du compte doit correspondre au membre : si la fonction ou le nom change, le compte perd l'accès. */
export const compteAdminAutorise = (roleAcces: string, fonction: string, nom: string) => roleAccesPourMembre(nom, fonction) === roleAcces;
/** E-mail de l'école de ces comptes : le compte n'est créé (voir provision.ts) qu'avec cette adresse. */
export const EMAILS_ATTENDUS: Partial<Record<RoleAcces, string>> = {
  president: 'mehdi.boutaibi@edu.isga.ma',
  webmaster: 'saad.kardad@edu.isga.ma',
  encadrant: 'lahcen.aitibourek@isga.ma',
  chef_ctf: 'zakariyaa.raoudi@edu.isga.ma'
};

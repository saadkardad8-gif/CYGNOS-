// Rôles d'accès au back-office et droits associés. Ce fichier est partagé par le serveur et par l'interface :
// il ne doit rien importer du serveur. Les droits sont toujours revérifiés côté serveur (voir api.ts).

export const ROLES_ACCES = {
  president: 'Président',
  encadrant: 'Encadrant',
  webmaster: 'Webmaster',
  chef_ctf: 'Chef d’équipe CTF',
  membre: 'Membre'
} as const;
export type RoleAcces = keyof typeof ROLES_ACCES;
export const ROLE_IDS = Object.keys(ROLES_ACCES) as [RoleAcces, ...RoleAcces[]];

export type Permission = 'candidatures' | 'messages' | 'comptes' | 'equipe' | 'parametres' | 'evenements' | 'actualites' | 'ctf' | 'ressources' | 'newsletter' | 'certificats';

/** Qui peut quoi. Le tableau de bord et « Mon compte » sont ouverts à tous les comptes. */
export const PERMISSIONS: Record<Permission, RoleAcces[]> = {
  candidatures: ['encadrant', 'president', 'webmaster'],
  messages: ['encadrant', 'president', 'webmaster'],
  comptes: [],
  equipe: ['encadrant', 'president', 'webmaster'],
  parametres: ['encadrant', 'president', 'webmaster'],
  evenements: ['encadrant', 'president', 'webmaster', 'chef_ctf'],
  actualites: ['encadrant', 'president', 'webmaster', 'chef_ctf'],
  ctf: ['encadrant', 'president', 'webmaster', 'chef_ctf'],
  ressources: ['encadrant', 'president', 'webmaster', 'chef_ctf'],
  newsletter: ['encadrant', 'president', 'webmaster'],
  certificats: ['encadrant', 'president', 'webmaster']
};

export const peut = (role: RoleAcces, permission: Permission) => PERMISSIONS[permission].includes(role);
export const permissionsDe = (role: RoleAcces) => (Object.keys(PERMISSIONS) as Permission[]).filter(p => peut(role, p));
/** Les administrateurs gèrent les comptes : il doit toujours en rester au moins un. */
export const estAdministrateur = (role: RoleAcces) => role === 'encadrant' || role === 'president' || role === 'webmaster';

/** Rôle proposé par défaut selon la fonction saisie dans l'onglet Équipe. */
export function roleParDefaut(fonction: string): RoleAcces {
  const f = fonction.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  if (f.includes('president')) return 'president';
  if (f.includes('encadrant')) return 'encadrant';
  if (f.includes('ctf')) return 'chef_ctf';
  return 'membre';
}

/** Ce que l'interface sait du compte connecté (réponse de /api/admin/moi). */
export type Moi = {
  id: string | null; nom: string; identifiant: string; email: string; fonction: string;
  roleAcces: RoleAcces; roleLibelle: string; permissions: Permission[]; totpActif: boolean; codesSecours: number; deuxfaRequise: boolean;
};

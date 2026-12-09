// Comptes du président et du webmaster, créés sans étape d'activation sur le site.
// Chaque personne calcule elle-même l'empreinte de son mot de passe (script « npm run empreinte »), puis l'empreinte est
// enregistrée dans une variable d'environnement de l'hébergement. Le mot de passe lui-même n'est jamais communiqué ni stocké.
// Ce fichier n'est importé que par le serveur.
import { createHash } from 'node:crypto';
import { creerCompteAdmin, creerMembre, definirMotDePasse, ecrireMeta, emailCompteUtilise, lireCompteAdminParIdentifiant, lireMeta, listerMembresSansCompte, ajouterAudit } from './db';
import { EMAILS_ATTENDUS, roleAccesPourMembre } from './acces';

const VARIABLES = { president: 'ADMIN_EMPREINTE_PRESIDENT', webmaster: 'ADMIN_EMPREINTE_WEBMASTER' } as const;
// Nouveau mot de passe fourni par le webmaster sous forme d'empreinte : crée le compte s'il manque, sinon remplace son mot de passe.
// Chaque valeur n'est appliquée qu'une fois (on mémorise son empreinte SHA-256) : un mot de passe changé ensuite depuis « Mon compte » n'est pas écrasé au redémarrage.
const NOUVELLES = {
  president: 'ADMIN_NOUVELLE_EMPREINTE_PRESIDENT', webmaster: 'ADMIN_NOUVELLE_EMPREINTE_WEBMASTER',
  encadrant: 'ADMIN_NOUVELLE_EMPREINTE_ENCADRANT', chef_ctf: 'ADMIN_NOUVELLE_EMPREINTE_CHEF_CTF', membre: 'ADMIN_NOUVELLE_EMPREINTE_MEMBRE'
} as const;
const FORMAT = /^([0-9a-f]{32}):([0-9a-f]{128})$/;

/** Crée les comptes prévus qui n'existent pas encore. Sans effet si la variable est absente ou si le compte existe déjà : un mot de passe changé depuis « Mon compte » n'est jamais écrasé. */
export function preparerComptesPrevus(): void {
  appliquerNouvellesEmpreintes();
  for (const role of Object.keys(VARIABLES) as (keyof typeof VARIABLES)[]) {
    // On retire espaces, retours à la ligne et guillemets : une copie depuis un terminal en ajoute souvent sans que l'on s'en aperçoive.
    const valeur = process.env[VARIABLES[role]]?.replace(/[\s"'`]/g, '');
    const email = EMAILS_ATTENDUS[role];
    if (!valeur || !email) continue;
    const m = FORMAT.exec(valeur);
    if (!m) { console.error(`[comptes] ${VARIABLES[role]} n'a pas le bon format (${valeur.length} caractères au lieu de 161) : générez-la avec « npm run empreinte ».`); continue; }
    try {
      if (emailCompteUtilise(email)) continue;
      const membre = listerMembresSansCompte().find(x => roleAccesPourMembre(x.nom, x.role) === role);
      if (!membre) continue;
      const id = creerCompteAdmin(membre.id, membre.nom.trim(), email, m[1], m[2], role);
      ajouterAudit(id, 'compte_active', id, '');
    } catch (e) { console.error('[comptes] création impossible', e); }
  }
}

/** Applique les variables ADMIN_NOUVELLE_EMPREINTE_* : crée le compte ou remplace son mot de passe (toutes ses sessions sont fermées). */
export function appliquerNouvellesEmpreintes(): void {
  for (const role of Object.keys(NOUVELLES) as (keyof typeof NOUVELLES)[]) {
    const valeur = process.env[NOUVELLES[role]]?.replace(/[\s"'`]/g, '');
    const email = EMAILS_ATTENDUS[role];
    if (!valeur || !email) continue;
    const m = FORMAT.exec(valeur);
    if (!m) { console.error(`[comptes] ${NOUVELLES[role]} n'a pas le bon format (${valeur.length} caractères au lieu de 161).`); continue; }
    try {
      const marque = createHash('sha256').update(valeur).digest('hex');
      if (lireMeta(`empreinte_appliquee_${role}`) === marque) continue; // déjà appliquée
      const compte = lireCompteAdminParIdentifiant(email);
      if (compte) {
        if (compte.roleAcces !== role) { console.error(`[comptes] ${email} existe avec un autre rôle : mot de passe non remplacé.`); continue; }
        definirMotDePasse(compte.id, m[1], m[2]);
        ajouterAudit(compte.id, 'mot_de_passe_remplace', compte.id, '');
      } else {
        let membre = listerMembresSansCompte().find(x => roleAccesPourMembre(x.nom, x.role) === role);
        // Un compte est rattaché à un membre de l'équipe : si Ismail n'a pas encore été ajouté dans l'onglet Équipe, on l'ajoute.
        if (!membre && role === 'membre') { const nom = 'Ismail El Karmani'; membre = { id: creerMembre({ nom, role: 'Membre' }), nom, role: 'Membre' }; }
        if (!membre) { console.error(`[comptes] aucun membre de l'équipe ne correspond au rôle « ${role} » : compte non créé.`); continue; }
        const id = creerCompteAdmin(membre.id, membre.nom.trim(), email, m[1], m[2], role);
        ajouterAudit(id, 'compte_active', id, '');
      }
      ecrireMeta(`empreinte_appliquee_${role}`, marque);
    } catch (e) { console.error('[comptes] application impossible', e); }
  }
}

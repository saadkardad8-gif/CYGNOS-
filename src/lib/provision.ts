// Comptes du président et du webmaster, créés sans étape d'activation sur le site.
// Chaque personne calcule elle-même l'empreinte de son mot de passe (script « npm run empreinte »), puis l'empreinte est
// enregistrée dans une variable d'environnement de l'hébergement. Le mot de passe lui-même n'est jamais communiqué ni stocké.
// Ce fichier n'est importé que par le serveur.
import { creerCompteAdmin, emailCompteUtilise, listerMembresSansCompte, ajouterAudit } from './db';
import { EMAILS_ATTENDUS, roleAccesPourMembre } from './acces';

const VARIABLES = { president: 'ADMIN_EMPREINTE_PRESIDENT', webmaster: 'ADMIN_EMPREINTE_WEBMASTER' } as const;
const FORMAT = /^([0-9a-f]{32}):([0-9a-f]{128})$/;

/** Crée les comptes prévus qui n'existent pas encore. Sans effet si la variable est absente ou si le compte existe déjà : un mot de passe changé depuis « Mon compte » n'est jamais écrasé. */
export function preparerComptesPrevus(): void {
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

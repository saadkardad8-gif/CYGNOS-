// Gabarit commun des routes d'administration « liste + création » et « modification + suppression ».
import type { NextRequest } from 'next/server';
import type { ZodType, ZodTypeDef } from 'zod';
import { erreur, exigerAdmin, journaliser, lireJson, reponse, sessionDe, type Contexte } from './api';
import type { Permission } from './roles';
import { erreursParChamp } from './validation';

type Options<D> = {
  permission: Permission; nom: string; schema: ZodType<D, ZodTypeDef, unknown>; cle: string;
  lister: () => unknown; creer: (donnees: D, auteur: string) => string;
  modifier: (id: string, donnees: D) => boolean; supprimer: (id: string) => boolean;
};

export function routesCrud<D>(o: Options<D>) {
  const lire = async (req: NextRequest) => {
    const r = o.schema.safeParse(await lireJson(req));
    return r.success ? { donnees: r.data } : { refus: reponse({ erreur: 'Le formulaire contient des erreurs.', erreurs: erreursParChamp(r.error) }, 400) };
  };
  return {
    collection: {
      async GET(req: NextRequest) {
        const refus = exigerAdmin(req, o.permission); if (refus) return refus;
        return reponse({ [o.cle]: o.lister() });
      },
      async POST(req: NextRequest) {
        const refus = exigerAdmin(req, o.permission); if (refus) return refus;
        const l = await lire(req); if ('refus' in l && l.refus) return l.refus;
        const id = o.creer(l.donnees as D, sessionDe(req)?.identifiant ?? '');
        journaliser(req, `${o.nom}_cree`, id);
        return reponse({ id }, 201);
      }
    },
    element: {
      async PUT(req: NextRequest, { params }: Contexte) {
        const refus = exigerAdmin(req, o.permission); if (refus) return refus;
        const l = await lire(req); if ('refus' in l && l.refus) return l.refus;
        const { id } = await params;
        if (!o.modifier(id, l.donnees as D)) return erreur('Élément introuvable.', 404);
        journaliser(req, `${o.nom}_modifie`, id);
        return reponse({ ok: true });
      },
      async DELETE(req: NextRequest, { params }: Contexte) {
        const refus = exigerAdmin(req, o.permission); if (refus) return refus;
        const { id } = await params;
        if (!o.supprimer(id)) return erreur('Élément introuvable.', 404);
        journaliser(req, `${o.nom}_supprime`, id);
        return reponse({ ok: true });
      }
    }
  };
}

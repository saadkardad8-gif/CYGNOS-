// Petit utilitaire pour appeler l’API depuis les composants React.
export type Reponse<T = Record<string, unknown>> = { ok: boolean; status: number; data: T & { erreur?: string; erreurs?: Record<string, string> } };

export async function appel<T = Record<string, unknown>>(url: string, methode = 'GET', corps?: unknown): Promise<Reponse<T>> {
  try {
    const r = await fetch(url, {
      method: methode, credentials: 'same-origin',
      headers: corps !== undefined ? { 'Content-Type': 'application/json' } : undefined,
      body: corps !== undefined ? JSON.stringify(corps) : undefined
    });
    const data = await r.json().catch(() => ({}));
    return { ok: r.ok, status: r.status, data };
  } catch {
    return { ok: false, status: 0, data: { erreur: 'Impossible de joindre le serveur. Vérifiez votre connexion.' } as Reponse<T>['data'] };
  }
}
export const dateHeureFr = (iso: string) => { const d = new Date(iso); return isNaN(d.getTime()) ? '' : d.toLocaleString('fr-FR', { dateStyle: 'medium', timeStyle: 'short' }); };

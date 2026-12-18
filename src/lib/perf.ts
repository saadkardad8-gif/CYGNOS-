/** Appareil modeste ou connexion lente : on garde le site complet, mais sans 3D ni effets lumineux coûteux. Évalué une seule fois. */
let cache: boolean | null = null;
export function appareilLeger(): boolean {
  if (cache !== null) return cache;
  if (typeof navigator === 'undefined') return false;
  const n = navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } };
  const c = n.connection;
  cache = Boolean(
    // Le nombre de cœurs et la mémoire ne servent plus de critère : un PC portable à 4 cœurs fait très bien tourner le loup 3D,
    // et la bascule automatique de Bouclier3D (images trop lentes) protège déjà les vraies machines faibles.
    c?.saveData || (c?.effectiveType && /(^|-)2g|3g/.test(c.effectiveType))
  );
  return cache;
}

/** Exécute `f` quand le navigateur est au repos (après le premier affichage), sans bloquer le chargement. */
export function auRepos(f: () => void, delaiMax = 1500): () => void {
  const w = window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number; cancelIdleCallback?: (id: number) => void };
  const lancer = () => {
    if (w.requestIdleCallback) { const id = w.requestIdleCallback(f, { timeout: delaiMax }); return () => w.cancelIdleCallback?.(id); }
    const id = window.setTimeout(f, 250); return () => clearTimeout(id);
  };
  let annuler = () => {};
  if (document.readyState === 'complete') annuler = lancer();
  else { const h = () => { annuler = lancer(); }; addEventListener('load', h, { once: true }); return () => { removeEventListener('load', h); annuler(); }; }
  return () => annuler();
}

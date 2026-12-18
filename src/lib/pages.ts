/** Vrai quand le site est construit en version statique pour GitHub Pages (npm run build:pages) : pas de serveur, donc ni administration,
 *  ni formulaires qui enregistrent, ni assistant IA. La valeur est fixée à la construction (NEXT_PUBLIC_PAGES=1). */
export const MODE_PAGES = process.env.NEXT_PUBLIC_PAGES === '1';

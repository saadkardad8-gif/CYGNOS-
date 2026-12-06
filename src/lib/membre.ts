// Sépare le nom complet d'un membre en prénom et nom. Sans serveur : utilisable par l'interface et par la base.
export function separerNom(nomComplet: string, prenom = ''): { prenom: string; nom: string } {
  const complet = nomComplet.trim().replace(/\s+/g, ' ');
  const p = prenom.trim();
  const bas = (v: string) => v.toLocaleLowerCase('fr');
  if (p) {
    if (bas(complet).startsWith(bas(p) + ' ')) return { prenom: complet.slice(0, p.length), nom: complet.slice(p.length).trim() };
    const mots = complet.split(' ');
    const i = mots.findIndex(m => bas(m) === bas(p));
    if (i >= 0) return { prenom: mots[i], nom: mots.filter((_, k) => k !== i).join(' ') };
    return { prenom: p, nom: complet };
  }
  const mots = complet.split(' ').filter(Boolean);
  return { prenom: mots[0] ?? '', nom: mots.slice(1).join(' ') };
}

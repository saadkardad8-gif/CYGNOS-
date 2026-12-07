/** Date du jour au Maroc, au format AAAA-MM-JJ (fuseau du club). */
export const aujourdhuiMaroc = (maintenant = new Date()) =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Casablanca', year: 'numeric', month: '2-digit', day: '2-digit' }).format(maintenant);

/** Lien qui ouvre la fenêtre « Nouveau message » de Gmail, destinataire et objet déjà remplis. */
export function lienGmail(destinataire: string, objet: string, corps = ''): string {
  const q = new URLSearchParams({ view: 'cm', fs: '1', to: destinataire, su: objet });
  if (corps) q.set('body', corps);
  return `https://mail.google.com/mail/?${q.toString()}`;
}

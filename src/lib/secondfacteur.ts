// Vérification du second facteur (code TOTP ou code de secours) au moment de la connexion et des opérations sensibles.
import { empreinteCle } from './chiffrement';
import { consommerCodeSecours, lireSecretTotp, noterPasTotp } from './db';
import { normaliserCodeSecours, ressembleCodeSecours, verifierCodeTotp } from './totp';

export const empreinteCodeSecours = (compteId: string, code: string) => empreinteCle(`code-secours:${compteId}`, normaliserCodeSecours(code));

/** Vrai si le code est valable. Un code TOTP ou de secours accepté ne peut plus servir ensuite. */
export function verifierSecondFacteur(compteId: string, saisi: string): boolean {
  if (ressembleCodeSecours(saisi)) return consommerCodeSecours(compteId, empreinteCodeSecours(compteId, saisi));
  const totp = lireSecretTotp(compteId);
  if (!totp?.actif) return false;
  const pas = verifierCodeTotp(totp.secret, saisi, totp.pas);
  return pas !== null && noterPasTotp(compteId, pas);
}

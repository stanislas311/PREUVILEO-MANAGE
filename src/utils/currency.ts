/**
 * Formatage strict en entiers FCFA sans décimales avec séparateurs de milliers
 * Exemple : 80000 -> "80 000 FCFA"
 */
export function formatFCFA(montant: number | undefined | null): string {
  if (montant === undefined || montant === null || isNaN(montant)) {
    return '0 FCFA';
  }
  // Arrondi strict à l'entier le plus proche (aucun nombre à virgule)
  const entier = Math.round(montant);
  const formated = entier.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  return `${formated} FCFA`;
}

/**
 * Parse une saisie utilisateur en entier FCFA sécurisé
 */
export function parseFCFA(saisie: string | number): number {
  if (typeof saisie === 'number') {
    return Math.max(0, Math.round(saisie));
  }
  if (!saisie) return 0;
  const net = saisie.toString().replace(/[^0-9]/g, '');
  return parseInt(net, 10) || 0;
}

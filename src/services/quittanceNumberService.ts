/**
 * Compteur de numéros de quittance encapsulé.
 * Un numéro n'est consommé qu'après validation atomique réussie.
 * Les numéros annulés ne sont jamais réutilisés (pas de trou à la réutilisation).
 */

export function formatNumeroQuittance(numero: number): string {
  return numero.toString().padStart(7, '0');
}

export interface QuittanceNumberCounter {
  /** Prochain numéro à attribuer (non consommé). */
  peek(): number;
  /** Consomme le prochain numéro et avance le compteur. */
  consume(): number;
  /** Valeur courante du compteur (prochain). */
  current(): number;
}

/**
 * Crée un compteur encapsulé à partir d'une valeur de départ.
 * La mutation de `prochain` est locale : l'appelant décide de persister
 * uniquement après un commit réussi.
 */
export function createQuittanceNumberCounter(prochainInitial: number): QuittanceNumberCounter {
  let prochain = Math.max(1, Math.round(prochainInitial));

  return {
    peek() {
      return prochain;
    },
    consume() {
      const n = prochain;
      prochain += 1;
      return n;
    },
    current() {
      return prochain;
    },
  };
}

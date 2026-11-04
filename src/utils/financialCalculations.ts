import { Echeance } from '@/types';

export interface ResultatAffectationFIFO {
  echeancesMisesAJour: Echeance[];
  surplusAvance: number; // Montant en surplus reporté en avance
  soldeRestantDuTotal: number; // Reste total dû après affectation
}

/**
 * Règle de gestion RG-18 & Séquence :
 * Répartition automatique d'un paiement sur les échéances ouvertes du bail,
 * de la plus ancienne à la plus récente (FIFO).
 * Le surplus est imputé en avance sur les mois suivants.
 */
export function affecterPaiementFIFO(
  echeancesOuvertes: Echeance[],
  montantPaiement: number
): ResultatAffectationFIFO {
  let restantADistribuer = Math.max(0, Math.round(montantPaiement));

  // Tri par date limite croissante (la plus ancienne d'abord)
  const echeancesTriees = [...echeancesOuvertes].sort((a, b) =>
    a.dateLimite.localeCompare(b.dateLimite)
  );

  const echeancesMisesAJour: Echeance[] = [];

  for (const ech of echeancesTriees) {
    if (ech.statut === 'SOLDEE') {
      echeancesMisesAJour.push({ ...ech });
      continue;
    }

    const resteDuActuel = ech.montant - ech.montantPaye;

    if (restantADistribuer <= 0) {
      echeancesMisesAJour.push({ ...ech });
      continue;
    }

    const imputation = Math.min(resteDuActuel, restantADistribuer);
    const nouveauMontantPaye = ech.montantPaye + imputation;
    const nouveauResteDu = ech.montant - nouveauMontantPaye;
    const nouveauStatut = nouveauResteDu === 0 ? 'SOLDEE' : 'PARTIELLE';

    echeancesMisesAJour.push({
      ...ech,
      montantPaye: nouveauMontantPaye,
      resteDu: nouveauResteDu,
      statut: nouveauStatut,
    });

    restantADistribuer -= imputation;
  }

  // Calcul du solde restant total dû
  const soldeRestantDuTotal = echeancesMisesAJour.reduce(
    (total, ech) => total + Math.max(0, ech.resteDu),
    0
  );

  return {
    echeancesMisesAJour,
    surplusAvance: restantADistribuer,
    soldeRestantDuTotal,
  };
}

/**
 * Règle RG-04 & RG-25 :
 * Frais d'agence = Taux du mandat × Loyers encaissés (10% par défaut).
 * Propriétés RAMIA GROUP : 0 FCFA de frais d'agence.
 */
export function calculerFraisAgence(
  loyersEncaisses: number,
  tauxCommission: number = 10,
  estRamiaGroup: boolean = false
): number {
  if (estRamiaGroup) {
    return 0;
  }
  return Math.round(loyersEncaisses * (tauxCommission / 100));
}

/**
 * Règle RG-27 & US-037 :
 * Montant à verser = Loyers encaissés − Frais d'agence − Travaux
 * Exemple de contrôle : 615 000 − 61 500 − 58 000 = 495 500 FCFA.
 */
export function calculerMontantAVerser(
  loyersEncaisses: number,
  fraisAgence: number,
  montantTravaux: number = 0
): number {
  const net = loyersEncaisses - fraisAgence - montantTravaux;
  return Math.max(0, Math.round(net));
}

/**
 * Règle RG-13, RG-40 & US-033 :
 * Restitution de caution = Caution versée − Coût des travaux de remise en état
 */
export function calculerRestitutionCaution(
  cautionInitiale: number,
  travauxRemiseEnEtat: number = 0
): number {
  const net = cautionInitiale - travauxRemiseEnEtat;
  return Math.max(0, Math.round(net));
}

/**
 * Règle RG-26 & US-036 :
 * Frais d'entrée = 1 mois de loyer.
 * Répartition libre entre 2 parties (démarcheur, propriétaire)
 * ou 3 parties (+ entreprise).
 * La somme des parts doit égaler le montant exact du mois de loyer.
 */
export function validerRepartitionFraisEntree(
  loyerMensuel: number,
  partDemarcheur: number,
  partProprietaire: number,
  partEntreprise?: number
): { valide: boolean; message?: string } {
  const somme = partDemarcheur + partProprietaire + (partEntreprise || 0);
  if (somme !== loyerMensuel) {
    return {
      valide: false,
      message: `La somme des parts (${somme.toLocaleString('fr-FR')} FCFA) doit être égale à 1 mois de loyer (${loyerMensuel.toLocaleString('fr-FR')} FCFA).`,
    };
  }
  return { valide: true };
}

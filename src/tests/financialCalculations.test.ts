import { describe, it, expect } from 'vitest';
import {
  affecterPaiementFIFO,
  calculerFraisAgence,
  calculerMontantAVerser,
  calculerRestitutionCaution,
  validerRepartitionFraisEntree,
} from '@/utils/financialCalculations';
import { Echeance } from '@/types';

describe('Calculs Financiers — PREUVILEO-MANAGE', () => {
  it('US-037 / RG-27 : Montant à verser au propriétaire (Exemple exact du CDC)', () => {
    // 615 000 - 61 500 - 58 000 = 495 500 FCFA
    const loyersEncaisses = 615000;
    const fraisAgence = calculerFraisAgence(loyersEncaisses, 10, false);
    expect(fraisAgence).toBe(61500);

    const travaux = 58000;
    const montantAVerser = calculerMontantAVerser(loyersEncaisses, fraisAgence, travaux);
    expect(montantAVerser).toBe(495500);
  });

  it('RG-04 / US-034 : Frais d’agence nuls pour les propriétés de RAMIA GROUP', () => {
    const loyersEncaisses = 500000;
    const fraisTiers = calculerFraisAgence(loyersEncaisses, 10, false);
    const fraisRamia = calculerFraisAgence(loyersEncaisses, 10, true);

    expect(fraisTiers).toBe(50000);
    expect(fraisRamia).toBe(0);
  });

  it('US-033 / RG-13 : Restitution de caution (Caution - Travaux de remise en état)', () => {
    const cautionInitiale = 120000; // 2 mois à 60 000 FCFA
    const travauxSortie = 45000;
    const restitue = calculerRestitutionCaution(cautionInitiale, travauxSortie);
    expect(restitue).toBe(75000);

    // Cas où les travaux dépassent la caution
    const grosTravaux = 150000;
    expect(calculerRestitutionCaution(cautionInitiale, grosTravaux)).toBe(0);
  });

  it('US-036 / RG-26 : Validation de la répartition libre des frais d’entrée (2 et 3 parties)', () => {
    const loyerMensuel = 60000;

    // Répartition 2 parties valide (somme = 60 000)
    const test2Parties = validerRepartitionFraisEntree(loyerMensuel, 30000, 30000);
    expect(test2Parties.valide).toBe(true);

    // Répartition 3 parties valide (ex: 25 000 + 25 000 + 10 000 = 60 000)
    const test3Parties = validerRepartitionFraisEntree(loyerMensuel, 25000, 25000, 10000);
    expect(test3Parties.valide).toBe(true);

    // Répartition invalide (somme != 60 000)
    const testInvalide = validerRepartitionFraisEntree(loyerMensuel, 30000, 20000);
    expect(testInvalide.valide).toBe(false);
  });

  describe('US-020 / RG-18 : Affectation FIFO des paiements', () => {
    const echeancesExemple: Echeance[] = [
      {
        id: 1,
        bailId: 10,
        mois: 8,
        annee: 2026,
        montant: 60000,
        dateLimite: '2026-08-10',
        montantPaye: 60000,
        resteDu: 0,
        statut: 'SOLDEE',
      },
      {
        id: 2,
        bailId: 10,
        mois: 9,
        annee: 2026,
        montant: 60000,
        dateLimite: '2026-09-10',
        montantPaye: 40000,
        resteDu: 20000,
        statut: 'PARTIELLE',
      },
      {
        id: 3,
        bailId: 10,
        mois: 10,
        annee: 2026,
        montant: 60000,
        dateLimite: '2026-10-10',
        montantPaye: 0,
        resteDu: 60000,
        statut: 'IMPAYEE',
      },
    ];

    it('Paiement partiel couvrant la plus ancienne échéance ouverte', () => {
      // Paiement de 35 000 FCFA :
      // - 20 000 FCFA soldent septembre (éch 2)
      // - 15 000 FCFA imputés sur octobre (éch 3)
      const res = affecterPaiementFIFO(echeancesExemple, 35000);

      expect(res.surplusAvance).toBe(0);
      expect(res.echeancesMisesAJour[1].statut).toBe('SOLDEE');
      expect(res.echeancesMisesAJour[1].resteDu).toBe(0);

      expect(res.echeancesMisesAJour[2].statut).toBe('PARTIELLE');
      expect(res.echeancesMisesAJour[2].montantPaye).toBe(15000);
      expect(res.echeancesMisesAJour[2].resteDu).toBe(45000);
      expect(res.soldeRestantDuTotal).toBe(45000);
    });

    it('Paiement avec surplus créant une avance sur mois futurs', () => {
      // Total restant dû : 20 000 + 60 000 = 80 000 FCFA.
      // Paiement de 100 000 FCFA :
      // - solde septembre (20 000)
      // - solde octobre (60 000)
      // - surplus en avance = 20 000 FCFA
      const res = affecterPaiementFIFO(echeancesExemple, 100000);

      expect(res.echeancesMisesAJour[1].statut).toBe('SOLDEE');
      expect(res.echeancesMisesAJour[2].statut).toBe('SOLDEE');
      expect(res.surplusAvance).toBe(20000);
      expect(res.soldeRestantDuTotal).toBe(0);
    });
  });
});

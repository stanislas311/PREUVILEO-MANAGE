import { describe, it, expect } from 'vitest';
import {
  SEED_BAUX,
  SEED_ECHEANCES,
  SEED_LOGEMENTS,
  SEED_MANDATS,
  SEED_PROPRIETAIRES,
  SEED_PROPRIETES,
} from '@/data/seedData';
import {
  computeOwnerStatement,
  statementToVersement,
} from '@/services/disbursementService';
import {
  calculerFraisAgence,
  calculerMontantAVerser,
} from '@/utils/financialCalculations';
import type { Travaux } from '@/types';

describe('Lot 3 — Versements', () => {
  it('exemple CDC : 615 000 − 61 500 − 58 000 = 495 500', () => {
    const frais = calculerFraisAgence(615000, 10, false);
    expect(frais).toBe(61500);
    expect(calculerMontantAVerser(615000, frais, 58000)).toBe(495500);
  });

  it('RAMIA GROUP : 0 % de frais et aucun versement', () => {
    const owner = SEED_PROPRIETAIRES.find((p) => p.estRamiaGroup)!;
    const prop = SEED_PROPRIETES.find((p) => p.proprietaireId === owner.id)!;
    const st = computeOwnerStatement({
      proprietaire: owner,
      propriete: prop,
      mois: 10,
      annee: 2026,
      logements: SEED_LOGEMENTS,
      baux: SEED_BAUX,
      echeances: SEED_ECHEANCES,
      travaux: [],
      mandats: SEED_MANDATS,
      dateRef: '2026-10-28',
    });
    expect(st.tauxApplique).toBe(0);
    expect(st.fraisAgence).toBe(0);
    expect(st.estRamiaGroup).toBe(true);
    expect(statementToVersement(st, 1)).toBeNull();
  });

  it('taux figé et déduction des travaux (non remise en état)', () => {
    const owner = SEED_PROPRIETAIRES.find((p) => p.id === 1)!;
    const prop = SEED_PROPRIETES.find((p) => p.id === 1)!;
    const travaux: Travaux[] = [
      {
        id: 1,
        logementId: 1,
        proprieteId: 1,
        description: 'Peinture',
        montant: 58000,
        date: '2026-10-12',
        statut: 'TERMINE',
        estRemiseEnEtat: false,
        accordProprietaire: true,
      },
    ];
    const st = computeOwnerStatement({
      proprietaire: owner,
      propriete: prop,
      mois: 10,
      annee: 2026,
      logements: SEED_LOGEMENTS,
      baux: SEED_BAUX,
      echeances: SEED_ECHEANCES,
      travaux,
      mandats: SEED_MANDATS,
      dateRef: '2026-10-28',
    });
    expect(st.tauxApplique).toBe(10);
    expect(st.fraisAgence).toBe(calculerFraisAgence(st.loyersEncaisses, 10, false));
    expect(st.montantTravaux).toBe(58000);
    expect(st.montantAVerser).toBe(
      calculerMontantAVerser(st.loyersEncaisses, st.fraisAgence, 58000)
    );
    const v = statementToVersement(st, 9)!;
    expect(v.tauxApplique).toBe(st.tauxApplique);
    expect(v.statut).toBe('A_VERSER');
  });

  it('Cohérence stricte : pour chaque propriétaire, les montants de la page Versements égalent ceux de son relevé (Point A.1)', () => {
    const mois = 10;
    const annee = 2026;
    const dateRef = '2026-10-28';

    const tiersOwners = SEED_PROPRIETAIRES.filter((p) => !p.estRamiaGroup);

    for (const owner of tiersOwners) {
      const ownerProps = SEED_PROPRIETES.filter((p) => p.proprietaireId === owner.id && !p.archive);

      for (const prop of ownerProps) {
        const statement = computeOwnerStatement({
          proprietaire: owner,
          propriete: prop,
          mois,
          annee,
          logements: SEED_LOGEMENTS,
          baux: SEED_BAUX,
          echeances: SEED_ECHEANCES,
          travaux: [],
          mandats: SEED_MANDATS,
          dateRef,
        });

        const versement = statementToVersement(statement, 100);
        if (versement) {
          // L'égalité stricte entre la ligne versement et le relevé
          expect(versement.loyersEncaisses).toBe(statement.loyersEncaisses);
          expect(versement.fraisAgence).toBe(statement.fraisAgence);
          expect(versement.montantTravaux).toBe(statement.montantTravaux);
          expect(versement.montantAVerser).toBe(statement.montantAVerser);
        }
      }
    }
  });
});

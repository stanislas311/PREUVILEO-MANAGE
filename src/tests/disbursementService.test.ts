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
  computeMonthlyDisbursementSummary,
  computeOwnerStatement,
  statementToVersement,
} from '@/services/disbursementService';
import {
  calculateFrozenMonthTotals,
  correctFrozenMonthTotals,
  getVersementReminder,
  isMonthClosed,
  travauxImputesSurCaution,
  validerVersementAutorise,
  validateWorkAllocation,
} from '@/services/lot3AccountingService';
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

  it('refuse la validation d’un versement au gestionnaire et l’autorise à la directrice (A6)', () => {
    const owner = SEED_PROPRIETAIRES.find((p) => p.id === 1)!;
    const property = SEED_PROPRIETES.find((p) => p.id === 1)!;
    const statement = computeOwnerStatement({
      proprietaire: owner,
      propriete: property,
      mois: 10,
      annee: 2026,
      logements: SEED_LOGEMENTS,
      baux: SEED_BAUX,
      echeances: SEED_ECHEANCES,
      travaux: [],
      mandats: SEED_MANDATS,
      dateRef: '2026-10-28',
    });
    const versement = statementToVersement(statement, 17)!;
    const data = { dateVersement: '2026-11-10', mode: 'VIREMENT' as const };

    expect(validerVersementAutorise([versement], 17, data, 'Gestionnaire', 2)).toEqual({
      ok: false,
      error: 'Réservé à la directrice.',
    });

    const approved = validerVersementAutorise([versement], 17, data, 'Administrateur', 1);
    expect(approved.ok).toBe(true);
    if (approved.ok) {
      expect(approved.versements[0]).toMatchObject({
        statut: 'VERSE',
        dateVersement: '2026-11-10',
        valideParId: 1,
      });
    }
  });

  it('fige les totaux, refuse les corrections au gestionnaire et journalise celles de la directrice (A7)', () => {
    const totals = calculateFrozenMonthTotals(SEED_ECHEANCES, 10, 2026);
    const closure = {
      mois: 10,
      annee: 2026,
      dateCloture: '2026-10-31',
      utilisateurId: 1,
      totauxFiges: totals,
    };

    expect(isMonthClosed([closure], '2026-10-12')).toBe(true);
    expect(isMonthClosed([closure], '2026-11-01')).toBe(false);
    expect(calculateFrozenMonthTotals(SEED_ECHEANCES, 10, 2026)).toEqual(totals);
    expect(
      correctFrozenMonthTotals(closure, totals, 'Correction refusée au gestionnaire', 'Gestionnaire')
    ).toMatchObject({ ok: false, error: 'Réservé à la directrice.' });

    const corrected = correctFrozenMonthTotals(
      closure,
      { attendu: totals.attendu + 1000, encaisse: totals.encaisse, reste: totals.reste + 1000 },
      'Justificatif reçu après clôture',
      'Administrateur'
    );
    expect(corrected.ok).toBe(true);
    if (corrected.ok) {
      expect(corrected.closure.totauxFiges.attendu).toBe(totals.attendu + 1000);
      expect(corrected.auditDetails).toContain('Justificatif reçu après clôture');
      expect(corrected.auditDetails).toContain('avant');
      expect(corrected.auditDetails).toContain('après');
    }
    expect(
      correctFrozenMonthTotals(closure, totals, '   ', 'Administrateur')
    ).toMatchObject({ ok: false, error: 'Motif obligatoire.' });
    expect(
      correctFrozenMonthTotals(
        closure,
        { attendu: 10, encaisse: 8, reste: 1 },
        'Incohérent',
        'Administrateur'
      )
    ).toMatchObject({ ok: false });
  });

  it('rappelle le versement avant le 15 et signale une échéance dépassée (A8)', () => {
    expect(getVersementReminder('A_VERSER', '2026-11-15', '2026-11-10')).toMatchObject({
      status: 'UPCOMING',
      label: 'Rappel : versement à effectuer avant le 15',
    });
    expect(getVersementReminder('A_VERSER', '2026-11-15', '2026-11-15').status).toBe('DUE');
    expect(getVersementReminder('A_VERSER', '2026-11-15', '2026-11-16').status).toBe('OVERDUE');
  });

  it('impute les travaux courants au versement et les remises en état terminées à la caution (A9)', () => {
    const linkedBailId = SEED_BAUX[0].id;
    const works: Travaux[] = [
      {
        id: 21,
        logementId: 1,
        proprieteId: 1,
        bailId: linkedBailId,
        description: 'Remise en état de la peinture',
        montant: 18000,
        date: '2026-10-12',
        statut: 'TERMINE',
        estRemiseEnEtat: true,
        accordProprietaire: true,
        justificatifs: ['facture-peinture.pdf', 'photo-sortie.jpg'],
      },
      {
        id: 22,
        logementId: 1,
        proprieteId: 1,
        bailId: linkedBailId,
        description: 'Intervention non terminée',
        montant: 7000,
        date: '2026-10-12',
        statut: 'EN_COURS',
        estRemiseEnEtat: true,
        accordProprietaire: true,
      },
      {
        id: 23,
        logementId: 1,
        proprieteId: 1,
        description: 'Réparation courante',
        montant: 12000,
        date: '2026-10-12',
        statut: 'TERMINE',
        estRemiseEnEtat: false,
        accordProprietaire: true,
        justificatifs: ['facture-reparation.pdf'],
      },
    ];
    const owner = SEED_PROPRIETAIRES.find((p) => p.id === 1)!;
    const property = SEED_PROPRIETES.find((p) => p.id === 1)!;
    const statement = computeOwnerStatement({
      proprietaire: owner,
      propriete: property,
      mois: 10,
      annee: 2026,
      logements: SEED_LOGEMENTS,
      baux: SEED_BAUX,
      echeances: SEED_ECHEANCES,
      travaux: works,
      mandats: SEED_MANDATS,
      dateRef: '2026-10-28',
    });

    expect(statement.montantTravaux).toBe(12000);
    expect(travauxImputesSurCaution(works, linkedBailId)).toBe(18000);
    expect(works[0].justificatifs).toEqual(['facture-peinture.pdf', 'photo-sortie.jpg']);
    expect(validateWorkAllocation(works[0], SEED_BAUX)).toEqual({ ok: true });
    expect(
      validateWorkAllocation(
        { ...works[0], justificatifs: [] },
        SEED_BAUX
      )
    ).toMatchObject({
      ok: false,
      error: 'Au moins un justificatif doit être rattaché aux travaux.',
    });
    expect(
      validateWorkAllocation(
        { ...works[0], bailId: undefined, justificatifs: ['facture.pdf'] },
        SEED_BAUX
      )
    ).toMatchObject({ ok: false });
  });

  describe('Tâche 4 — Page Versements & Synthèse dynamique', () => {
    const seedTravaux: Travaux[] = [
      {
        id: 1,
        logementId: 1,
        proprieteId: 1,
        description: 'Réfection peinture cage d’escalier',
        montant: 58000,
        date: '2026-10-12',
        statut: 'TERMINE',
        estRemiseEnEtat: false,
        accordProprietaire: true,
        justificatifs: ['devis-peinture.pdf', 'facture-artisan.pdf'],
      },
    ];

    it('deux mois différents donnent des synthèses financières différentes (Tâche 4.a)', () => {
      const summaryOct = computeMonthlyDisbursementSummary({
        mois: 10,
        annee: 2026,
        proprietaires: SEED_PROPRIETAIRES,
        proprietes: SEED_PROPRIETES,
        logements: SEED_LOGEMENTS,
        baux: SEED_BAUX,
        echeances: SEED_ECHEANCES,
        travaux: seedTravaux,
        mandats: SEED_MANDATS,
        dateRef: '2026-10-28',
      });

      const summarySep = computeMonthlyDisbursementSummary({
        mois: 9,
        annee: 2026,
        proprietaires: SEED_PROPRIETAIRES,
        proprietes: SEED_PROPRIETES,
        logements: SEED_LOGEMENTS,
        baux: SEED_BAUX,
        echeances: SEED_ECHEANCES,
        travaux: seedTravaux,
        mandats: SEED_MANDATS,
        dateRef: '2026-09-28',
      });

      // Octobre a des impayés/avances partielles et 58 000 FCFA de travaux
      expect(summaryOct.totalTravaux).toBe(58000);
      expect(summaryOct.totalLoyersEncaisses).toBe(480000); // loyers tiers encaissés (hors RAMIA GROUP)
      expect(summaryOct.totalNetAVerser).toBe(
        summaryOct.totalLoyersEncaisses - summaryOct.totalFraisAgence - 58000
      );

      // Septembre a tous les loyers soldés et 0 travaux
      expect(summarySep.totalTravaux).toBe(0);
      expect(summarySep.totalLoyersEncaisses).toBe(615000); // tous baux actifs soldés pour les tiers
      expect(summarySep.totalNetAVerser).toBe(
        summarySep.totalLoyersEncaisses - summarySep.totalFraisAgence
      );

      // Les deux mois donnent des synthèses nettement différentes
      expect(summaryOct.totalNetAVerser).not.toBe(summarySep.totalNetAVerser);
      expect(summaryOct.totalLoyersEncaisses).not.toBe(summarySep.totalLoyersEncaisses);
      expect(summaryOct.totalTravaux).not.toBe(summarySep.totalTravaux);
    });

    it('un mois sans travaux n’a aucune déduction et le net est loyers moins frais (Tâche 4.a)', () => {
      const summarySansTravaux = computeMonthlyDisbursementSummary({
        mois: 8,
        annee: 2026,
        proprietaires: SEED_PROPRIETAIRES,
        proprietes: SEED_PROPRIETES,
        logements: SEED_LOGEMENTS,
        baux: SEED_BAUX,
        echeances: SEED_ECHEANCES,
        travaux: seedTravaux, // uniquement en 2026-10
        mandats: SEED_MANDATS,
        dateRef: '2026-08-28',
      });

      expect(summarySansTravaux.totalTravaux).toBe(0);
      expect(summarySansTravaux.totalNetAVerser).toBe(
        summarySansTravaux.totalLoyersEncaisses - summarySansTravaux.totalFraisAgence
      );
    });

    it('le jeu de données ne répète pas les mêmes travaux chaque mois (Tâche 4.a)', () => {
      // Les travaux seed ne ciblent que le mois d'octobre 2026
      const travauxOct = seedTravaux.filter((t) => t.date.startsWith('2026-10'));
      const travauxSep = seedTravaux.filter((t) => t.date.startsWith('2026-09'));
      const travauxNov = seedTravaux.filter((t) => t.date.startsWith('2026-11'));

      expect(travauxOct.length).toBe(1);
      expect(travauxSep.length).toBe(0);
      expect(travauxNov.length).toBe(0);
    });

    it('clôture du mois et règle de motif : pas de motif pour clôturer, motif obligatoire pour corriger (Tâche 4.b)', () => {
      const totals = calculateFrozenMonthTotals(SEED_ECHEANCES, 10, 2026);
      const closure = {
        mois: 10,
        annee: 2026,
        dateCloture: '2026-10-31',
        utilisateurId: 1,
        totauxFiges: totals,
      };

      // La clôture fige les chiffres
      expect(isMonthClosed([closure], '2026-10-15')).toBe(true);

      // Sans motif de correction : refusé
      const sansMotif = correctFrozenMonthTotals(closure, totals, '', 'Administrateur');
      expect(sansMotif.ok).toBe(false);
      if (!sansMotif.ok) {
        expect(sansMotif.error).toBe('Motif obligatoire.');
      }

      // Avec motif de correction obligatoire : accepté et journalisé
      const avecMotif = correctFrozenMonthTotals(
        closure,
        { attendu: totals.attendu, encaisse: totals.encaisse, reste: totals.reste },
        'Régularisation quittance suite chèque retourné',
        'Administrateur'
      );
      expect(avecMotif.ok).toBe(true);
      if (avecMotif.ok) {
        expect(avecMotif.auditDetails).toContain('Régularisation quittance suite chèque retourné');
      }
    });
  });
});

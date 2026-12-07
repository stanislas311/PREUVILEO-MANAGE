import { describe, expect, it } from 'vitest';
import {
  attribuerLogementAtomic,
  getStatutLogementDerive,
  libererLogementAtomic,
  synchroniserStatutLogements,
  type AttribuerLogementInput,
  type UnitLifecycleSnapshot,
} from '@/services/unitLifecycleService';
import {
  assertOccupationCoherence,
  computeDashboardMetrics,
} from '@/utils/dashboardMetrics';
import { DEFAULT_CONFIG } from '@/config/appConfig';
import {
  SEED_AFFECTATIONS,
  SEED_BAUX,
  SEED_CANDIDATS,
  SEED_CAUTIONS,
  SEED_ECHEANCES,
  SEED_LOGEMENTS,
  SEED_LOCATAIRES,
  SEED_MANDATS,
  SEED_PAIEMENTS,
  SEED_PROPRIETAIRES,
  SEED_PROPRIETES,
  SEED_QUITTANCES,
  SEED_ROLES,
  SEED_USERS,
} from '@/data/seedData';
import type { AppState } from '@/store/useAppStore';
import type { Candidat } from '@/types';
import { formatFCFA } from '@/utils/currency';

const TEST_INITIAL_RECEIPT_NUMBER = 4522;

function makeSnapshot(): UnitLifecycleSnapshot {
  return {
    logements: structuredClone(SEED_LOGEMENTS),
    proprietes: structuredClone(SEED_PROPRIETES),
    locataires: structuredClone(SEED_LOCATAIRES),
    candidats: structuredClone(SEED_CANDIDATS),
    baux: structuredClone(SEED_BAUX),
    echeances: structuredClone(SEED_ECHEANCES),
    cautions: structuredClone(SEED_CAUTIONS),
    paiements: structuredClone(SEED_PAIEMENTS),
    quittances: structuredClone(SEED_QUITTANCES),
    affectations: structuredClone(SEED_AFFECTATIONS),
    avances: [],
    fraisEntrees: [],
    travaux: [],
    moisClotures: [],
    journal: [],
    prochainNumeroQuittance: TEST_INITIAL_RECEIPT_NUMBER,
    dateReference: '2026-11-15',
  };
}

function toAppState(snapshot: UnitLifecycleSnapshot): AppState {
  return {
    config: {
      ...DEFAULT_CONFIG,
      dateReferenceSimulation: snapshot.dateReference,
      prochainNumeroQuittance: snapshot.prochainNumeroQuittance,
    },
    currentUser: null,
    isLocked: false,
    activeScreen: 'dashboard',
    proprietaires: structuredClone(SEED_PROPRIETAIRES),
    mandats: structuredClone(SEED_MANDATS),
    proprietes: snapshot.proprietes,
    logements: snapshot.logements,
    locataires: snapshot.locataires,
    baux: snapshot.baux,
    echeances: snapshot.echeances,
    paiements: snapshot.paiements,
    quittances: snapshot.quittances,
    affectations: snapshot.affectations,
    avances: snapshot.avances,
    cautions: snapshot.cautions,
    fraisEntrees: snapshot.fraisEntrees,
    versements: [],
    travaux: snapshot.travaux,
    moisClotures: snapshot.moisClotures,
    utilisateurs: structuredClone(SEED_USERS),
    roles: structuredClone(SEED_ROLES),
    journal: snapshot.journal,
    dossiersImpayes: [],
    etapesImpayes: [],
    importBatches: [],
    candidats: snapshot.candidats,
    encaissementsVisites: [],
  };
}

function candidateAvecAccord(): Candidat {
  return {
    ...structuredClone(SEED_CANDIDATS[0]),
    statutVisite: 'ACCEPTEE',
    encaissementVisiteId: 1,
  };
}

function attributionInput(
  overrides: Partial<AttribuerLogementInput> = {}
): AttribuerLogementInput {
  return {
    logementId: 5,
    candidatId: 1,
    bail: {
      dateEntree: '2026-11-01',
      loyerConvenu: 55000,
      moisCaution: 2,
      moisAvance: 2,
      fraisEntree: 55000,
    },
    modeVersementEntree: 'SEPARE',
    motifsQuittancesEntree: {
      caution: 'Caution test',
      avance: 'Avance test',
    },
    fraisEntreeSplit: {
      nombreParties: 2,
      partDemarcheur: 30000,
      partProprietaire: 25000,
    },
    utilisateurId: 2,
    utilisateurNom: 'Directrice Test',
    dateHeure: '2026-11-01T09:00:00.000Z',
    ...overrides,
  };
}

describe('Cycle de vie du logement', () => {
  it('attribue un logement vacant à un candidat en une opération complète', () => {
    const snapshot = makeSnapshot();
    snapshot.candidats = snapshot.candidats.map((candidat) =>
      candidat.id === 1 ? candidateAvecAccord() : candidat
    );
    const numeroInitial = snapshot.prochainNumeroQuittance;

    const result = attribuerLogementAtomic(snapshot, attributionInput());

    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(result.bail).toMatchObject({
      logementId: 5,
      locataireId: result.locataire.id,
      loyerConvenu: 55000,
      statut: 'ACTIF',
    });
    expect(result.logement).toMatchObject({
      id: 5,
      statut: 'OCCUPE',
      dateLiberation: undefined,
    });
    expect(result.locataire).toMatchObject({
      nom: 'Dago',
      prenom: 'Mariam',
      telephone: '07 11 22 33 44',
    });
    expect(result.candidat).toMatchObject({
      id: 1,
      transformeEnLocataire: true,
      locataireId: result.locataire.id,
    });

    expect(result.echeances).toHaveLength(12);
    expect(result.echeances.every((e) => e.bailId === result.bail.id)).toBe(true);
    expect(result.echeances.every((e) => e.montant === 55000)).toBe(true);
    expect(result.echeances[0]).toMatchObject({ mois: 11, annee: 2026 });
    expect(result.echeances[11]).toMatchObject({ mois: 10, annee: 2027 });

    expect(result.caution).toMatchObject({
      bailId: result.bail.id,
      montantVerse: 110000,
      statut: 'ACTIVE',
    });
    expect(result.paiements).toHaveLength(2);
    expect(result.quittances).toHaveLength(2);
    expect(
      result.quittances.reduce((sum, quittance) => sum + quittance.montant, 0)
    ).toBe(220000);
    expect(result.snapshot.prochainNumeroQuittance).toBe(numeroInitial + 2);
    expect(result.affectations).toHaveLength(2);
    expect(
      result.affectations.reduce((sum, affectation) => sum + affectation.montant, 0)
    ).toBe(110000);

    expect(result.journal.map((entry) => entry.action)).toEqual([
      'Attribution logement',
      'Candidat converti en locataire',
      'Création locataire',
    ]);
    const attributionLog = result.journal[0];
    expect(attributionLog.details).toContain('Logement PAL-12');
    expect(attributionLog.details).toContain('Mariam Dago');
    expect(attributionLog.details).toContain(`Loyer ${formatFCFA(55000)}`);
    expect(attributionLog.details).toContain(`Caution ${formatFCFA(110000)}`);
    expect(attributionLog.details).toContain(`Avance ${formatFCFA(110000)}`);

    expect(result.snapshot.logements.find((logement) => logement.id === 5)?.statut).toBe(
      'OCCUPE'
    );
    expect(result.snapshot.baux).toHaveLength(SEED_BAUX.length + 1);
    expect(result.snapshot.locataires).toHaveLength(SEED_LOCATAIRES.length + 1);
    expect(result.snapshot.candidats[0].transformeEnLocataire).toBe(true);
    expect(result.snapshot.echeances).toHaveLength(SEED_ECHEANCES.length + 12);
    expect(result.snapshot.journal[0].action).toBe('Attribution logement');

    const metrics = computeDashboardMetrics(toAppState(result.snapshot));
    expect(metrics.logementsOccupes).toBe(12);
    expect(metrics.logementsVacants).toBe(5);
    expect(metrics.bauxActifs).toBe(12);
    expect(metrics.totalLocataires).toBe(12);
    expect(assertOccupationCoherence(toAppState(result.snapshot))).toEqual([]);
  });

  it('refuse une attribution sur un logement déjà couvert par un bail actif', () => {
    const snapshot = makeSnapshot();
    snapshot.logements = snapshot.logements.map((logement) =>
      logement.id === 1 ? { ...logement, statut: 'VACANT' } : logement
    );

    const result = attribuerLogementAtomic(
      snapshot,
      attributionInput({
        logementId: 1,
        candidatId: undefined,
        locataireId: 1,
        bail: {
          dateEntree: '2026-11-01',
          loyerConvenu: 60000,
          moisCaution: 2,
          moisAvance: 2,
          fraisEntree: 60000,
        },
      })
    );

    expect(result).toEqual({
      ok: false,
      error: 'Ce logement est déjà occupé par un bail actif.',
    });
    expect(snapshot.baux).toHaveLength(SEED_BAUX.length);
  });

  it('libère un logement, clôt le bail et calcule la restitution de caution', () => {
    const snapshot = makeSnapshot();
    const futureEcheanceId =
      Math.max(...snapshot.echeances.map((echeance) => echeance.id)) + 1;
    snapshot.echeances.push({
      id: futureEcheanceId,
      bailId: 1,
      mois: 12,
      annee: 2026,
      montant: 60000,
      dateLimite: '2026-12-10',
      montantPaye: 0,
      resteDu: 60000,
      statut: 'A_ECHOIR',
    });
    snapshot.travaux = [
      {
        id: 1,
        logementId: 1,
        proprieteId: 1,
        description: 'Remise en état après départ',
        montant: 20000,
        date: '2026-11-20',
        statut: 'TERMINE',
        estRemiseEnEtat: true,
        bailId: 1,
        accordProprietaire: true,
        justificatifs: ['devis-remise-en-etat.pdf'],
      },
    ];
    const impayeOctobre = snapshot.echeances.find(
      (echeance) =>
        echeance.bailId === 1 && echeance.mois === 10 && echeance.annee === 2026
    )!;

    const result = libererLogementAtomic(snapshot, {
      logementId: 1,
      dateSortie: '2026-11-30',
      loyerDemande: 65000,
      utilisateurId: 2,
      utilisateurNom: 'Directrice Test',
      dateHeure: '2026-11-30T10:00:00.000Z',
    });

    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(result.bail).toMatchObject({
      id: 1,
      statut: 'TERMINE',
      dateSortie: '2026-11-30',
    });
    expect(result.logement).toMatchObject({
      id: 1,
      statut: 'VACANT',
      dateLiberation: '2026-11-30',
      loyerMensuel: 65000,
    });
    expect(result.caution).toMatchObject({
      bailId: 1,
      montantVerse: 120000,
      montantTravauxDeduits: 20000,
      montantRestitue: 100000,
      statut: 'RESTITUEE_PARTIELLEMENT',
      dateRestitution: '2026-11-30',
    });
    expect(result.montantRestitue).toBe(100000);
    expect(result.travauxDeduits).toBe(20000);
    expect(result.impayesSortie).toMatchObject({
      existe: true,
      nombreEcheances: 1,
      montantTotal: 25000,
    });
    expect(result.impayesSortie.echeanceIds).toContain(impayeOctobre.id);
    expect(result.alerteImpayes).toContain(formatFCFA(25000));

    expect(
      result.snapshot.echeances.some((echeance) => echeance.id === futureEcheanceId)
    ).toBe(false);
    expect(result.snapshot.baux.find((bail) => bail.id === 1)?.statut).toBe('TERMINE');
    expect(result.snapshot.logements.find((logement) => logement.id === 1)?.statut).toBe(
      'VACANT'
    );
    expect(result.snapshot.cautions.find((caution) => caution.bailId === 1)?.statut).toBe(
      'RESTITUEE_PARTIELLEMENT'
    );
    expect(result.journal.action).toBe('Libération logement');
    expect(result.journal.details).toContain('Bail #1');
    expect(result.journal.details).toContain('clôturé le 2026-11-30');
    expect(result.journal.details).toContain(`Loyer demandé ${formatFCFA(65000)}`);
    expect(result.journal.details).toContain(`Caution restituée ${formatFCFA(100000)}`);
    expect(result.journal.details).toContain('Impayés signalés à la sortie');

    const metrics = computeDashboardMetrics(toAppState(result.snapshot));
    expect(metrics.logementsOccupes).toBe(10);
    expect(metrics.logementsVacants).toBe(7);
    expect(metrics.bauxActifs).toBe(10);
    expect(assertOccupationCoherence(toAppState(result.snapshot))).toEqual([]);
  });

  it('refuse la libération sans bail actif', () => {
    const snapshot = makeSnapshot();
    const result = libererLogementAtomic(snapshot, {
      logementId: 5,
      dateSortie: '2026-11-30',
      utilisateurId: 2,
    });

    expect(result).toEqual({
      ok: false,
      error: 'Aucun bail actif à clôturer pour ce logement.',
    });
    expect(snapshot.baux).toHaveLength(SEED_BAUX.length);
  });

  it("déduit toujours l'occupation des baux actifs", () => {
    const vacantAvecStatutObsolete = {
      ...structuredClone(SEED_LOGEMENTS.find((logement) => logement.id === 5)!),
      statut: 'OCCUPE' as const,
    };
    const occupeAvecStatutObsolete = {
      ...structuredClone(SEED_LOGEMENTS.find((logement) => logement.id === 1)!),
      statut: 'VACANT' as const,
      dateLiberation: '2026-01-01',
    };
    const enTravaux = {
      ...structuredClone(SEED_LOGEMENTS.find((logement) => logement.id === 5)!),
      statut: 'EN_TRAVAUX' as const,
    };

    expect(getStatutLogementDerive(vacantAvecStatutObsolete, SEED_BAUX)).toBe('VACANT');
    expect(getStatutLogementDerive(occupeAvecStatutObsolete, SEED_BAUX)).toBe('OCCUPE');
    expect(getStatutLogementDerive(enTravaux, SEED_BAUX)).toBe('EN_TRAVAUX');

    const synchronises = synchroniserStatutLogements(
      [vacantAvecStatutObsolete, occupeAvecStatutObsolete, enTravaux],
      SEED_BAUX
    );
    expect(synchronises[0].statut).toBe('VACANT');
    expect(synchronises[1]).toMatchObject({
      statut: 'OCCUPE',
      dateLiberation: undefined,
    });
    expect(synchronises[2].statut).toBe('EN_TRAVAUX');

    const staleSnapshot = makeSnapshot();
    staleSnapshot.logements = staleSnapshot.logements.map((logement) =>
      logement.id === 5 ? { ...logement, statut: 'OCCUPE' } : logement
    );
    const errors = assertOccupationCoherence(toAppState(staleSnapshot));
    expect(errors.some((error) => error.includes('PAL-12'))).toBe(true);
  });
});

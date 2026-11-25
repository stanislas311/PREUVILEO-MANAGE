import { describe, it, expect } from 'vitest';
import {
  SEED_PROPRIETAIRES,
  SEED_PROPRIETES,
  SEED_LOGEMENTS,
  SEED_LOCATAIRES,
  SEED_BAUX,
  SEED_ECHEANCES,
  SEED_MANDATS,
  SEED_PAIEMENTS,
  SEED_QUITTANCES,
  SEED_USERS,
  SEED_ROLES,
  SEED_CANDIDATS,
} from '@/data/seedData';
import { DEFAULT_CONFIG } from '@/config/appConfig';
import type { AppState } from '@/store/useAppStore';
import {
  assertOccupationCoherence,
  computeDashboardMetrics,
} from '@/utils/dashboardMetrics';
import { estEnRetard } from '@/utils/dateUtils';

function seedState(): AppState {
  return {
    config: { ...DEFAULT_CONFIG },
    currentUser: null,
    isLocked: false,
    activeScreen: 'dashboard',
    proprietaires: SEED_PROPRIETAIRES,
    mandats: SEED_MANDATS,
    proprietes: SEED_PROPRIETES,
    logements: SEED_LOGEMENTS,
    locataires: SEED_LOCATAIRES,
    baux: SEED_BAUX,
    echeances: SEED_ECHEANCES,
    paiements: SEED_PAIEMENTS,
    quittances: SEED_QUITTANCES,
    affectations: [],
    avances: [],
    cautions: [],
    fraisEntrees: [],
    versements: [],
    travaux: [],
    moisClotures: [],
    utilisateurs: SEED_USERS,
    roles: SEED_ROLES,
    journal: [],
    dossiersImpayes: [],
    etapesImpayes: [],
    importBatches: [],
    candidats: SEED_CANDIDATS,
    encaissementsVisites: [],
  };
}

describe('Cohérence seed & tableau de bord', () => {
  const state = seedState();
  const m = computeDashboardMetrics(state);

  it('respecte les invariants occupation / baux / logements', () => {
    const errors = assertOccupationCoherence(state);
    expect(errors).toEqual([]);
  });

  it('aligne les KPI dashboard sur les listes du store', () => {
    expect(m.totalProprietes).toBe(state.proprietes.filter((p) => !p.archive).length);
    expect(m.totalProprietes).toBeGreaterThanOrEqual(13);
    expect(m.totalProprietesTiers).toBe(10);
    expect(m.totalProprietesRamia).toBe(3);

    expect(m.totalLogements).toBe(state.logements.length);
    expect(m.totalLogements).toBeGreaterThanOrEqual(13);

    expect(m.logementsOccupes).toBe(
      state.logements.filter((l) => l.statut === 'OCCUPE').length
    );
    expect(m.logementsVacants).toBe(
      state.logements.filter((l) => l.statut === 'VACANT').length
    );
    expect(m.logementsOccupes + m.logementsVacants).toBe(m.totalLogements);

    expect(m.bauxActifs).toBe(state.baux.filter((b) => b.statut === 'ACTIF').length);
    expect(m.bauxActifs).toBe(m.logementsOccupes);

    expect(m.totalLocataires).toBe(state.locataires.length);
    expect(m.totalLocataires).toBe(m.bauxActifs);

    const retard = state.echeances.filter(
      (e) =>
        e.statut !== 'SOLDEE' &&
        estEnRetard(e, state.config.dateReferenceSimulation)
    ).length;
    expect(m.echeancesEnRetard).toBe(retard);
  });

  it('calcule les totaux du mois de référence depuis les échéances', () => {
    const { moisRef, anneeRef } = m;
    const mois = state.echeances.filter(
      (e) => e.mois === moisRef && e.annee === anneeRef
    );
    expect(m.totalAttenduMois).toBe(mois.reduce((s, e) => s + e.montant, 0));
    expect(m.totalEncaisseMois).toBe(mois.reduce((s, e) => s + e.montantPaye, 0));
    expect(m.totalResteMois).toBe(mois.reduce((s, e) => s + e.resteDu, 0));
  });

  it('fournit une série mensuelle de 12 points pour les graphiques', () => {
    expect(m.serieMensuelle).toHaveLength(12);
    expect(m.serieMensuelle.some((p) => p.attendu > 0)).toBe(true);
  });

  it('aligne la somme des tranches d’ancienneté sur le total affiché et la liste des impayés', () => {
    expect(m.impayesParAnciennete.map((t) => t.name)).toEqual([
      '1 à 7 jours',
      '8 à 30 jours',
      '31 à 60 jours',
      'Plus de 60 jours',
    ]);

    const listeImpayes = state.echeances.filter(
      (e) =>
        e.statut !== 'SOLDEE' &&
        e.resteDu > 0 &&
        estEnRetard(e, state.config.dateReferenceSimulation)
    );
    const totalListeMontant = listeImpayes.reduce((s, e) => s + e.resteDu, 0);
    const sommeTranchesMontant = m.impayesParAnciennete.reduce((s, t) => s + t.montant, 0);
    const sommeTranchesEcheances = m.impayesParAnciennete.reduce(
      (s, t) => s + t.nombreEcheances,
      0
    );

    expect(sommeTranchesMontant).toBe(m.totalImpayesMontant);
    expect(sommeTranchesMontant).toBe(totalListeMontant);
    expect(sommeTranchesEcheances).toBe(m.totalImpayesEcheances);
    expect(sommeTranchesEcheances).toBe(listeImpayes.length);
    expect(m.echeancesEnRetard).toBe(listeImpayes.length);

    for (const t of m.impayesParAnciennete) {
      expect(t.details).toHaveLength(t.nombreEcheances);
      expect(t.details.reduce((s, d) => s + d.resteDu, 0)).toBe(t.montant);
    }
  });

  it('répartit correctement toutes les tranches et gère un état sans impayés', () => {
    const base = seedState();
    const mixedState: AppState = {
      ...base,
      config: { ...base.config, dateReferenceSimulation: '2026-10-28' },
      echeances: [
        // 3 jours de retard (2026-10-25 -> 2026-10-28)
        { id: 1001, bailId: 1, mois: 10, annee: 2026, montant: 60000, dateLimite: '2026-10-25', montantPaye: 10000, resteDu: 50000, statut: 'PARTIELLE' },
        // 18 jours de retard (2026-10-10 -> 2026-10-28)
        { id: 1002, bailId: 2, mois: 10, annee: 2026, montant: 60000, dateLimite: '2026-10-10', montantPaye: 0, resteDu: 60000, statut: 'IMPAYEE' },
        // 48 jours de retard (2026-09-10 -> 2026-10-28)
        { id: 1003, bailId: 3, mois: 9, annee: 2026, montant: 65000, dateLimite: '2026-09-10', montantPaye: 0, resteDu: 65000, statut: 'IMPAYEE' },
        // 79 jours de retard (2026-08-10 -> 2026-10-28)
        { id: 1004, bailId: 4, mois: 8, annee: 2026, montant: 45000, dateLimite: '2026-08-10', montantPaye: 0, resteDu: 45000, statut: 'IMPAYEE' },
      ],
    };

    const mixedMetrics = computeDashboardMetrics(mixedState);
    expect(mixedMetrics.impayesParAnciennete.map((t) => [t.name, t.montant, t.nombreEcheances])).toEqual([
      ['1 à 7 jours', 50000, 1],
      ['8 à 30 jours', 60000, 1],
      ['31 à 60 jours', 65000, 1],
      ['Plus de 60 jours', 45000, 1],
    ]);
    expect(mixedMetrics.totalImpayesMontant).toBe(220000);
    expect(mixedMetrics.totalImpayesEcheances).toBe(4);

    const zeroState: AppState = {
      ...base,
      echeances: base.echeances.map((e) => ({
        ...e,
        montantPaye: e.montant,
        resteDu: 0,
        statut: 'SOLDEE' as const,
      })),
    };
    const zeroMetrics = computeDashboardMetrics(zeroState);
    expect(zeroMetrics.totalImpayesMontant).toBe(0);
    expect(zeroMetrics.totalImpayesEcheances).toBe(0);
    expect(zeroMetrics.impayesParAnciennete).toHaveLength(4);
    expect(zeroMetrics.impayesParAnciennete.every((t) => t.montant === 0 && t.nombreEcheances === 0)).toBe(true);
  });

  it('aligne le total de l’anneau des échéances sur le nombre d’échéances du mois de la page Loyers', () => {
    const echeancesMoisLoyers = state.echeances.filter((e) => {
      if (e.mois !== m.moisRef || e.annee !== m.anneeRef) return false;
      const bail = state.baux.find((b) => b.id === e.bailId);
      const logement = bail ? state.logements.find((l) => l.id === bail.logementId) : undefined;
      const propriete = logement ? state.proprietes.find((p) => p.id === logement.proprieteId) : undefined;
      return Boolean(logement && propriete);
    });

    const totalAnneau = m.echeancesParStatut.reduce((s, d) => s + d.value, 0);
    const totalMontantAnneau = m.echeancesParStatut.reduce((s, d) => s + d.montant, 0);

    expect(m.echeancesParStatut.map((d) => d.name)).toEqual([
      'Soldées',
      'Partielles',
      'Impayées',
      'À échoir',
    ]);
    expect(m.echeancesParStatut.find((d) => d.statut === 'IMPAYEE')?.name).toBe('Impayées');
    expect(m.echeancesEnRetard).toBe(
      m.echeancesEnRetardImpayees + m.echeancesEnRetardPartielles
    );
    const retardList = state.echeances.filter(
      (e) =>
        e.statut !== 'SOLDEE' &&
        e.resteDu > 0 &&
        estEnRetard(e, state.config.dateReferenceSimulation)
    );
    expect(m.echeancesEnRetardImpayees).toBe(
      retardList.filter((e) => e.statut === 'IMPAYEE').length
    );
    expect(m.echeancesEnRetardPartielles).toBe(
      retardList.filter((e) => e.statut === 'PARTIELLE').length
    );
    expect(totalAnneau).toBe(echeancesMoisLoyers.length);
    expect(totalMontantAnneau).toBe(m.totalAttenduMois);
  });
});

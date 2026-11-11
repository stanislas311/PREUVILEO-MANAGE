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
});

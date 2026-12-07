import { describe, it, expect } from 'vitest';
import { computeDashboardMetrics } from '@/utils/dashboardMetrics';
import { commitPaymentAtomic } from '@/services/paymentService';
import { activateLease } from '@/services/leaseService';
import {
  SEED_BAUX,
  SEED_ECHEANCES,
  SEED_PAIEMENTS,
  SEED_QUITTANCES,
  SEED_AFFECTATIONS,
  SEED_LOCATAIRES,
  SEED_LOGEMENTS,
  SEED_PROPRIETES,
  SEED_PROPRIETAIRES,
  SEED_MANDATS,
  SEED_USERS,
  SEED_ROLES,
  SEED_CANDIDATS,
} from '@/data/seedData';
import { DEFAULT_CONFIG } from '@/config/appConfig';
import type { AppState } from '@/store/useAppStore';

function baseState(): AppState {
  return {
    config: {
      ...DEFAULT_CONFIG,
      prochainNumeroQuittance: 4522,
      dateReferenceSimulation: '2026-10-28',
    },
    currentUser: SEED_USERS[0],
    isLocked: false,
    activeScreen: 'dashboard',
    proprietaires: SEED_PROPRIETAIRES,
    mandats: SEED_MANDATS,
    proprietes: SEED_PROPRIETES,
    logements: SEED_LOGEMENTS,
    locataires: SEED_LOCATAIRES,
    baux: SEED_BAUX,
    echeances: SEED_ECHEANCES.map((e) => ({ ...e })),
    paiements: SEED_PAIEMENTS.map((p) => ({ ...p })),
    quittances: SEED_QUITTANCES.map((q) => ({ ...q })),
    affectations: SEED_AFFECTATIONS.map((a) => ({ ...a })),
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

describe('Réactivité store → KPI (sans rechargement)', () => {
  it('un paiement met à jour les totaux dashboard et loyers du mois', () => {
    const state = baseState();
    const before = computeDashboardMetrics(state);
    const res = commitPaymentAtomic(
      {
        echeances: state.echeances,
        paiements: state.paiements,
        quittances: state.quittances,
        affectations: state.affectations,
        avances: state.avances,
        baux: state.baux,
        locataires: state.locataires,
        logements: state.logements,
        proprietes: state.proprietes,
        prochainNumeroQuittance: state.config.prochainNumeroQuittance,
        journal: state.journal,
      },
      {
        locataireId: 4, // Yao — octobre impayée
        montant: 60000,
        datePaiement: '2026-10-28',
        mode: 'ESPECES',
        utilisateurSaisieId: 1,
      }
    );
    expect(res.ok).toBe(true);
    if (!res.ok) return;

    const afterState: AppState = {
      ...state,
      echeances: res.snapshot.echeances,
      paiements: res.snapshot.paiements,
      quittances: res.snapshot.quittances,
      affectations: res.snapshot.affectations,
      avances: res.snapshot.avances,
      config: {
        ...state.config,
        prochainNumeroQuittance: res.snapshot.prochainNumeroQuittance,
      },
      journal: res.snapshot.journal,
    };
    const after = computeDashboardMetrics(afterState);

    expect(after.totalEncaisseMois).toBe(before.totalEncaisseMois + 60000);
    expect(after.totalResteMois).toBe(before.totalResteMois - 60000);
    expect(after.echeancesEnRetard).toBe(before.echeancesEnRetard - 1);

    const loyersOct = afterState.echeances.filter((e) => e.mois === 10 && e.annee === 2026);
    expect(loyersOct.reduce((s, e) => s + e.montantPaye, 0)).toBe(after.totalEncaisseMois);
  });

  it('un nouveau bail met à jour occupation, locataires occupés et échéances', () => {
    const state = baseState();
    const before = computeDashboardMetrics(state);
    const vacant = state.logements.find((l) => l.statut === 'VACANT')!;
    const res = activateLease({
      bail: {
        locataireId: state.locataires[0].id,
        logementId: vacant.id,
        dateEntree: '2026-10-01',
        loyerConvenu: vacant.loyerMensuel,
        moisCaution: 2,
        montantCaution: vacant.loyerMensuel * 2,
        moisAvance: 2,
        montantAvance: vacant.loyerMensuel * 2,
        fraisEntree: vacant.loyerMensuel,
      },
      utilisateurId: 1,
      prochainNumeroQuittance: state.config.prochainNumeroQuittance,
      logements: state.logements,
      proprietes: state.proprietes,
      locataires: state.locataires,
    });
    const afterState: AppState = {
      ...state,
      logements: state.logements.map((l) =>
        l.id === vacant.id ? { ...l, statut: 'OCCUPE' } : l
      ),
      baux: [...state.baux, res.bail],
      echeances: [...state.echeances, ...res.echeances],
      paiements: [...state.paiements, ...res.paiements],
      quittances: [...state.quittances, ...res.quittances],
    };
    const after = computeDashboardMetrics(afterState);
    expect(after.logementsOccupes).toBe(before.logementsOccupes + 1);
    expect(after.bauxActifs).toBe(before.bauxActifs + 1);
    expect(after.logementsOccupes).toBe(after.bauxActifs);
  });
});

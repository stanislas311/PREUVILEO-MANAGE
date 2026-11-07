import { describe, it, expect } from 'vitest';
import {
  SEED_LOCATAIRES,
  SEED_LOGEMENTS,
  SEED_PROPRIETES,
} from '@/data/seedData';
import { DEFAULT_CONFIG } from '@/config/appConfig';
import {
  activateLease,
  ensureEcheancesForMonth,
  generateEcheancesForBail,
} from '@/services/leaseService';

describe('Lot 2 — Création de bail (US-018 / US-030 / US-032)', () => {
  const vacant = SEED_LOGEMENTS.find((l) => l.statut === 'VACANT')!;

  it('génère les échéances mensuelles sur la durée du bail (12 mois par défaut)', () => {
    const echs = generateEcheancesForBail(99, 55000, '2026-11-01', undefined, 1, 12);
    expect(echs).toHaveLength(12);
    expect(echs[0].mois).toBe(11);
    expect(echs[0].annee).toBe(2026);
    expect(echs[0].dateLimite).toBe('2026-11-10');
    expect(echs[11].mois).toBe(10);
    expect(echs[11].annee).toBe(2027);
    expect(echs.every((e) => e.montant === 55000 && e.statut === 'A_ECHOIR')).toBe(true);
  });

  it('création d’un bail : caution 2 mois, avance 2 mois, quittances, 2 premières échéances soldées', () => {
    const loyer = vacant.loyerMensuel;
    const res = activateLease({
      bail: {
        locataireId: SEED_LOCATAIRES[0].id,
        logementId: vacant.id,
        dateEntree: '2026-11-01',
        loyerConvenu: loyer,
        moisCaution: 2,
        montantCaution: loyer * 2,
        moisAvance: 2,
        montantAvance: loyer * 2,
        fraisEntree: loyer,
      },
      utilisateurId: 1,
      prochainNumeroQuittance: DEFAULT_CONFIG.prochainNumeroQuittance,
      nextBailId: 100,
      nextEcheanceId: 1000,
      nextPaiementId: 200,
      nextQuittanceId: 300,
      nextCautionId: 400,
      nextAffectationId: 500,
      nextAvanceId: 600,
      logements: SEED_LOGEMENTS,
      proprietes: SEED_PROPRIETES,
      locataires: SEED_LOCATAIRES,
      fraisEntreeSplit: {
        nombreParties: 2,
        partDemarcheur: Math.floor(loyer / 2),
        partProprietaire: loyer - Math.floor(loyer / 2),
      },
    });

    expect(res.echeances).toHaveLength(12);
    expect(res.caution.montantVerse).toBe(loyer * 2);
    expect(res.caution.statut).toBe('ACTIVE');
    expect(res.paiements).toHaveLength(2); // caution + avance
    expect(res.quittances).toHaveLength(2);
    expect(res.quittances[0].numero).toBe(4522);
    expect(res.quittances[1].numero).toBe(4523);
    expect(res.prochainNumeroQuittance).toBe(4524);

    const firstTwo = res.echeances.slice(0, 2);
    expect(firstTwo.every((e) => e.statut === 'SOLDEE' && e.resteDu === 0)).toBe(true);
    expect(res.echeances[2].statut).toBe('A_ECHOIR');
    expect(res.fraisEntree?.montantTotal).toBe(loyer);
  });

  it('génère l’échéance manquante à l’ouverture du mois suivant', () => {
    const res = activateLease({
      bail: {
        locataireId: SEED_LOCATAIRES[0].id,
        logementId: vacant.id,
        dateEntree: '2026-11-01',
        dateSortie: '2026-11-30',
        loyerConvenu: vacant.loyerMensuel,
        moisCaution: 0,
        montantCaution: 0,
        moisAvance: 0,
        montantAvance: 0,
        fraisEntree: vacant.loyerMensuel,
      },
      dureeMoisDefaut: 1,
      utilisateurId: 1,
      prochainNumeroQuittance: 4522,
      nextBailId: 101,
      nextEcheanceId: 1,
      logements: SEED_LOGEMENTS,
      proprietes: SEED_PROPRIETES,
      locataires: SEED_LOCATAIRES,
    });
    expect(res.echeances).toHaveLength(1);

    const opened = ensureEcheancesForMonth([res.bail], res.echeances, 12, 2026, 50);
    // dateSortie novembre → pas d'échéance décembre
    expect(opened.added).toBe(0);

    const openBail = { ...res.bail, dateSortie: undefined };
    const next = ensureEcheancesForMonth([openBail], res.echeances, 12, 2026, 50);
    expect(next.added).toBe(1);
    expect(next.echeances.find((e) => e.mois === 12 && e.annee === 2026)?.statut).toBe(
      'A_ECHOIR'
    );
  });
});

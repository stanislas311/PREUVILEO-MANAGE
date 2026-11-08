import { describe, it, expect } from 'vitest';
import {
  SEED_BAUX,
  SEED_ECHEANCES,
  SEED_PAIEMENTS,
  SEED_QUITTANCES,
  SEED_AFFECTATIONS,
  SEED_LOCATAIRES,
  SEED_LOGEMENTS,
  SEED_PROPRIETES,
} from '@/data/seedData';
import { DEFAULT_CONFIG } from '@/config/appConfig';
import {
  cancelPaymentAtomic,
  checkDuplicatePayment,
  commitPaymentAtomic,
  previewAllocation,
  type PaymentSnapshot,
} from '@/services/paymentService';
import { createQuittanceNumberCounter } from '@/services/quittanceNumberService';
import { affecterPaiementFIFO } from '@/utils/financialCalculations';
import type { Echeance } from '@/types';

function baseSnapshot(overrides?: Partial<PaymentSnapshot>): PaymentSnapshot {
  return {
    echeances: SEED_ECHEANCES.map((e) => ({ ...e })),
    paiements: SEED_PAIEMENTS.map((p) => ({ ...p })),
    quittances: SEED_QUITTANCES.map((q) => ({ ...q })),
    affectations: SEED_AFFECTATIONS.map((a) => ({ ...a })),
    avances: [],
    baux: SEED_BAUX,
    locataires: SEED_LOCATAIRES,
    logements: SEED_LOGEMENTS,
    proprietes: SEED_PROPRIETES,
    prochainNumeroQuittance: DEFAULT_CONFIG.prochainNumeroQuittance,
    journal: [],
    ...overrides,
  };
}

describe('Lot 2 — Paiements & quittances', () => {
  it('paiement partiel puis complément solde l’échéance', () => {
    // Bail 4 (Yao) : octobre IMPAYEE 60 000
    const snap = baseSnapshot();
    const partiel = commitPaymentAtomic(snap, {
      locataireId: 4,
      montant: 25000,
      datePaiement: '2026-10-28',
      mode: 'ESPECES',
      utilisateurSaisieId: 1,
    });
    expect(partiel.ok).toBe(true);
    if (!partiel.ok) return;

    const echOct = partiel.snapshot.echeances.find(
      (e) => e.bailId === 4 && e.mois === 10 && e.annee === 2026
    )!;
    expect(echOct.statut).toBe('PARTIELLE');
    expect(echOct.montantPaye).toBe(25000);
    expect(echOct.resteDu).toBe(35000);
    expect(partiel.quittance.avance).toBe(25000);
    expect(partiel.quittance.reste).toBe(35000);
    expect(partiel.quittance.motif).toContain('Loyer');

    const complement = commitPaymentAtomic(partiel.snapshot, {
      locataireId: 4,
      montant: 35000,
      datePaiement: '2026-10-29',
      mode: 'ESPECES',
      utilisateurSaisieId: 1,
    });
    expect(complement.ok).toBe(true);
    if (!complement.ok) return;

    const echFinal = complement.snapshot.echeances.find(
      (e) => e.bailId === 4 && e.mois === 10 && e.annee === 2026
    )!;
    expect(echFinal.statut).toBe('SOLDEE');
    expect(echFinal.resteDu).toBe(0);
    expect(complement.snapshot.prochainNumeroQuittance).toBe(
      DEFAULT_CONFIG.prochainNumeroQuittance + 2
    );
  });

  it('2 mois d’avance : surplus après soldes FIFO', () => {
    const bail = SEED_BAUX.find((b) => b.id === 2)!; // 60 000
    // Ne garder que 1 échéance ouverte à 60 000
    const echeances: Echeance[] = [
      {
        id: 9001,
        bailId: 2,
        mois: 10,
        annee: 2026,
        montant: 60000,
        dateLimite: '2026-10-10',
        montantPaye: 0,
        resteDu: 60000,
        statut: 'IMPAYEE',
      },
    ];
    const montant = bail.loyerConvenu * 3; // 1 mois + 2 mois avance
    const preview = previewAllocation(echeances, montant);
    expect(preview.surplusAvance).toBe(bail.loyerConvenu * 2);

    const snap = baseSnapshot({
      echeances,
      paiements: [],
      quittances: [],
      affectations: [],
    });
    const res = commitPaymentAtomic(snap, {
      locataireId: 2,
      montant,
      datePaiement: '2026-10-15',
      mode: 'ESPECES',
      utilisateurSaisieId: 1,
    });
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.snapshot.avances).toHaveLength(1);
    expect(res.snapshot.avances[0].montant).toBe(120000);
    expect(res.snapshot.echeances[0].statut).toBe('SOLDEE');
  });

  it('avertissement de doublon (même locataire, montant, jour)', () => {
    const dup = checkDuplicatePayment(SEED_PAIEMENTS, 2, 60000, '2026-10-08');
    expect(dup.isDuplicate).toBe(true);

    const blocked = commitPaymentAtomic(baseSnapshot(), {
      locataireId: 2,
      montant: 60000,
      datePaiement: '2026-10-08',
      mode: 'ESPECES',
      utilisateurSaisieId: 1,
    });
    expect(blocked.ok).toBe(false);

    const forced = commitPaymentAtomic(baseSnapshot(), {
      locataireId: 2,
      montant: 60000,
      datePaiement: '2026-10-08',
      mode: 'ESPECES',
      confirmeDoublon: true,
      utilisateurSaisieId: 1,
    });
    expect(forced.ok).toBe(true);
  });

  it('numéros de quittance consécutifs sans trou', () => {
    const counter = createQuittanceNumberCounter(4522);
    expect(counter.peek()).toBe(4522);
    expect(counter.consume()).toBe(4522);
    expect(counter.consume()).toBe(4523);
    expect(counter.current()).toBe(4524);

    const snap = baseSnapshot();
    const a = commitPaymentAtomic(snap, {
      locataireId: 4,
      montant: 10000,
      datePaiement: '2026-10-20',
      mode: 'ESPECES',
      utilisateurSaisieId: 1,
    });
    expect(a.ok).toBe(true);
    if (!a.ok) return;
    expect(a.quittance.numero).toBe(4522);

    const b = commitPaymentAtomic(a.snapshot, {
      locataireId: 4,
      montant: 10000,
      datePaiement: '2026-10-21',
      mode: 'ESPECES',
      utilisateurSaisieId: 1,
    });
    expect(b.ok).toBe(true);
    if (!b.ok) return;
    expect(b.quittance.numero).toBe(4523);
    expect(b.snapshot.prochainNumeroQuittance).toBe(4524);
  });

  it('échec en cours de validation : rien n’est enregistré, numéro non consommé', () => {
    const snap = baseSnapshot();
    const avant = snap.prochainNumeroQuittance;
    const fail = commitPaymentAtomic(
      snap,
      {
        locataireId: 4,
        montant: 15000,
        datePaiement: '2026-10-22',
        mode: 'ESPECES',
        utilisateurSaisieId: 1,
      },
      { forceFailAfterNumber: true }
    );
    expect(fail.ok).toBe(false);
    if (fail.ok) return;
    expect(fail.consumedNumber).toBe(false);
    // Snapshot d'origine intact
    expect(snap.paiements).toHaveLength(SEED_PAIEMENTS.length);
    expect(snap.prochainNumeroQuittance).toBe(avant);
  });

  it('annulation de paiement restaure les échéances', () => {
    const snap = baseSnapshot();
    const created = commitPaymentAtomic(snap, {
      locataireId: 4,
      montant: 40000,
      datePaiement: '2026-10-25',
      mode: 'ESPECES',
      utilisateurSaisieId: 1,
    });
    expect(created.ok).toBe(true);
    if (!created.ok) return;

    const echAvantAnnul = created.snapshot.echeances.find(
      (e) => e.bailId === 4 && e.mois === 10 && e.annee === 2026
    )!;
    expect(echAvantAnnul.montantPaye).toBe(40000);

    const cancelled = cancelPaymentAtomic(
      created.snapshot,
      created.paiement.id,
      'Erreur de saisie',
      1
    );
    expect(cancelled.ok).toBe(true);
    if (!cancelled.ok) return;

    const ech = cancelled.snapshot.echeances.find(
      (e) => e.bailId === 4 && e.mois === 10 && e.annee === 2026
    )!;
    expect(ech.montantPaye).toBe(0);
    expect(ech.resteDu).toBe(60000);
    expect(cancelled.snapshot.paiements.find((p) => p.id === created.paiement.id)?.annule).toBe(
      true
    );
    expect(
      cancelled.snapshot.quittances.find((q) => q.paiementId === created.paiement.id)?.annulee
    ).toBe(true);
    expect(cancelled.snapshot.journal[0].action).toBe('Annulation paiement');
  });

  it('FIFO : affectation de la plus ancienne à la plus récente', () => {
    const echeances: Echeance[] = [
      {
        id: 1,
        bailId: 1,
        mois: 9,
        annee: 2026,
        montant: 60000,
        dateLimite: '2026-09-10',
        montantPaye: 20000,
        resteDu: 40000,
        statut: 'PARTIELLE',
      },
      {
        id: 2,
        bailId: 1,
        mois: 10,
        annee: 2026,
        montant: 60000,
        dateLimite: '2026-10-10',
        montantPaye: 0,
        resteDu: 60000,
        statut: 'IMPAYEE',
      },
    ];
    const res = affecterPaiementFIFO(echeances, 50000);
    expect(res.echeancesMisesAJour[0].statut).toBe('SOLDEE');
    expect(res.echeancesMisesAJour[1].montantPaye).toBe(10000);
    expect(res.surplusAvance).toBe(0);
  });
});

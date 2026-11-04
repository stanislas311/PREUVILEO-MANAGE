import { describe, it, expect } from 'vitest';
import { estEnRetard, joursDeRetard } from '@/utils/dateUtils';
import { Echeance } from '@/types';

describe('Règle Métier US-045 & RG-30 : Retard dynamique calculé', () => {
  const dateReferenceAujourdhui = '2026-10-28';

  it('Une échéance SOLDEE n’est JAMAIS en retard, même après la date limite', () => {
    const echeanceSoldee: Pick<Echeance, 'statut' | 'dateLimite'> = {
      statut: 'SOLDEE',
      dateLimite: '2026-10-10',
    };
    expect(estEnRetard(echeanceSoldee, dateReferenceAujourdhui)).toBe(false);
    expect(joursDeRetard(echeanceSoldee, dateReferenceAujourdhui)).toBe(0);
  });

  it('Une échéance IMPAYEE passée après le 10 est EN RETARD avec calcul des jours', () => {
    // Cas de Yao Serge : échéance au 10/10/2026, date du jour au 28/10/2026 (18 jours de retard)
    const echeanceYaoSerge: Pick<Echeance, 'statut' | 'dateLimite'> = {
      statut: 'IMPAYEE',
      dateLimite: '2026-10-10',
    };
    expect(estEnRetard(echeanceYaoSerge, dateReferenceAujourdhui)).toBe(true);
    expect(joursDeRetard(echeanceYaoSerge, dateReferenceAujourdhui)).toBe(18);
  });

  it('Une échéance PARTIELLE après le 10 est ÉGALEMENT EN RETARD (solde restant)', () => {
    // Cas d’Aminata Koné : 35 000 payés sur 60 000, reste 25 000 dû après le 10/10
    const echeancePartielle: Pick<Echeance, 'statut' | 'dateLimite'> = {
      statut: 'PARTIELLE',
      dateLimite: '2026-10-10',
    };
    expect(estEnRetard(echeancePartielle, dateReferenceAujourdhui)).toBe(true);
    expect(joursDeRetard(echeancePartielle, dateReferenceAujourdhui)).toBe(18);
  });

  it('Une échéance future statut IMPAYEE (non échue) n’est PAS en retard', () => {
    // Dans le diagramme de séquence, les échéances de mois futurs sont générées/créées IMPAYEE
    // mais leur date limite est le 10/11/2026 ou 10/12/2026. Au 28/10/2026, elles ne sont PAS en retard !
    const echeanceFutureNovembre: Pick<Echeance, 'statut' | 'dateLimite'> = {
      statut: 'IMPAYEE',
      dateLimite: '2026-11-10',
    };
    expect(estEnRetard(echeanceFutureNovembre, dateReferenceAujourdhui)).toBe(false);
    expect(joursDeRetard(echeanceFutureNovembre, dateReferenceAujourdhui)).toBe(0);
  });

  it('Une échéance statut A_ECHOIR n’est PAS en retard avant le 10', () => {
    const echeanceAEchoir: Pick<Echeance, 'statut' | 'dateLimite'> = {
      statut: 'A_ECHOIR',
      dateLimite: '2026-11-10',
    };
    expect(estEnRetard(echeanceAEchoir, dateReferenceAujourdhui)).toBe(false);
  });
});

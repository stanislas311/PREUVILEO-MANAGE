import { describe, expect, it } from 'vitest';
import {
  getConfigurationPieceIdentite,
  validerPieceIdentite,
} from '@/services/identityDocumentService';

describe('validerPieceIdentite', () => {
  it('accepte une CNI avec un numéro au format souple et ignore les dates des autres pièces', () => {
    const resultat = validerPieceIdentite({
      typeIdentite: 'CNI',
      numeroIdentite: ' C 0123-456/789 ',
      dateExpirationPiece: '2031-05-12',
      dateDelivrancePiece: '2026-02-20',
    });

    expect(resultat.ok).toBe(true);
    if (!resultat.ok) return;
    expect(resultat.data.typeIdentite).toBe('CNI');
    expect(resultat.data.numeroIdentite).toBe('C 0123-456/789');
    expect('dateExpirationPiece' in resultat.data).toBe(false);
    expect('dateDelivrancePiece' in resultat.data).toBe(false);
  });

  it('exige et conserve la date d’expiration pour un passeport', () => {
    const resultat = validerPieceIdentite({
      typeIdentite: 'Passeport',
      numeroIdentite: '09AA12837',
      dateExpirationPiece: '2031-05-12',
      dateDelivrancePiece: '2026-02-20',
    });

    expect(resultat.ok).toBe(true);
    if (!resultat.ok) return;
    expect(resultat.data.dateExpirationPiece).toBe('2031-05-12');
    expect('dateDelivrancePiece' in resultat.data).toBe(false);
  });

  it('refuse un passeport sans date d’expiration', () => {
    const resultat = validerPieceIdentite({
      typeIdentite: 'Passeport',
      numeroIdentite: '09AA12837',
    });

    expect(resultat.ok).toBe(false);
    if (resultat.ok) return;
    expect(resultat.erreurs.dateExpirationPiece).toBeTruthy();
  });

  it('exige et conserve la date de délivrance pour une attestation', () => {
    const resultat = validerPieceIdentite({
      typeIdentite: 'Attestation',
      numeroIdentite: 'ATT-2026-009',
      dateDelivrancePiece: '2026-02-20',
      dateExpirationPiece: '2031-05-12',
    });

    expect(resultat.ok).toBe(true);
    if (!resultat.ok) return;
    expect(resultat.data.dateDelivrancePiece).toBe('2026-02-20');
    expect('dateExpirationPiece' in resultat.data).toBe(false);
  });

  it('refuse une attestation sans date de délivrance', () => {
    const resultat = validerPieceIdentite({
      typeIdentite: 'Attestation',
      numeroIdentite: 'ATT-2026-009',
    });

    expect(resultat.ok).toBe(false);
    if (resultat.ok) return;
    expect(resultat.erreurs.dateDelivrancePiece).toBeTruthy();
  });

  it('refuse une date inexistante', () => {
    const resultat = validerPieceIdentite({
      typeIdentite: 'Passeport',
      numeroIdentite: '09AA12837',
      dateExpirationPiece: '2026-02-30',
    });

    expect(resultat.ok).toBe(false);
    if (resultat.ok) return;
    expect(resultat.erreurs.dateExpirationPiece).toContain('invalide');
  });

  it('refuse un numéro vide ou trop court', () => {
    const vide = validerPieceIdentite({ typeIdentite: 'CNI', numeroIdentite: '   ' });
    const court = validerPieceIdentite({ typeIdentite: 'CNI', numeroIdentite: 'C1' });

    expect(vide.ok).toBe(false);
    expect(court.ok).toBe(false);
    if (vide.ok || court.ok) return;
    expect(vide.erreurs.numeroIdentite).toContain('obligatoire');
    expect(court.erreurs.numeroIdentite).toContain('trop court');
  });
});

describe('getConfigurationPieceIdentite', () => {
  it('adapte les libellés, exemples et dates au type de pièce', () => {
    expect(getConfigurationPieceIdentite('CNI').numeroLabel).toBe('Numéro de la CNI');
    expect(getConfigurationPieceIdentite('CNI').dateField).toBeUndefined();
    expect(getConfigurationPieceIdentite('Passeport')).toMatchObject({
      numeroLabel: 'Numéro du passeport',
      dateField: 'dateExpirationPiece',
    });
    expect(getConfigurationPieceIdentite('Attestation')).toMatchObject({
      numeroLabel: "Numéro de l'attestation",
      dateField: 'dateDelivrancePiece',
    });
  });
});

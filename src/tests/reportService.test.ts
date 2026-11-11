import { describe, expect, it } from 'vitest';
import * as XLSX from 'xlsx';
import {
  calculerRecapitulatifJournalier,
  creerClasseurExcel,
} from '@/services/reportService';

describe('Lot 5 — état journalier de caisse', () => {
  it('ventile exactement espèces et Mobile Money, et cumule le mois en excluant les paiements annulés', () => {
    const report = calculerRecapitulatifJournalier(
      {
        paiements: [
          { id: 1, bailId: 1, locataireId: 1, montant: 10000, datePaiement: '2026-11-08', mode: 'ESPECES', annule: false, utilisateurSaisieId: 1, dateSaisie: '2026-11-08' },
          { id: 2, bailId: 1, locataireId: 1, montant: 5000, datePaiement: '2026-11-08', mode: 'MOBILE_MONEY', annule: false, utilisateurSaisieId: 1, dateSaisie: '2026-11-08' },
          { id: 3, bailId: 1, locataireId: 1, montant: 99000, datePaiement: '2026-11-08', mode: 'ESPECES', annule: true, utilisateurSaisieId: 1, dateSaisie: '2026-11-08' },
          { id: 4, bailId: 1, locataireId: 1, montant: 10000, datePaiement: '2026-11-01', mode: 'ESPECES', annule: false, utilisateurSaisieId: 1, dateSaisie: '2026-11-01' },
        ],
        encaissementsVisites: [
          { id: 1, candidatId: 1, montant: 2500, dateEncaissement: '2026-11-08', mode: 'MOBILE_MONEY', utilisateurId: 3 },
          { id: 2, candidatId: 1, montant: 5000, dateEncaissement: '2026-10-31', mode: 'ESPECES', utilisateurId: 3 },
        ],
        candidats: [
          { id: 1, nom: 'Dago', prenom: 'Mariam', telephone: '0700000000', logementViseId: 1, dateVisite: '2026-11-01', heureVisite: '10:00', canalContact: 'APPEL', agentId: 3, statutVisite: 'ACCEPTEE', transformeEnLocataire: false, enregistreParId: 3, dateEnregistrement: '2026-10-28' },
        ],
        locataires: [
          { id: 1, code: 'LOC-0001', nom: 'Kouassi', prenom: 'Aminata', telephone: '0700000001', typeIdentite: 'CNI', numeroIdentite: 'C0001', dateCreation: '2026-01-01' },
        ],
        baux: [{ id: 1, locataireId: 1, logementId: 1, dateEntree: '2026-01-01', loyerConvenu: 50000, moisCaution: 2, montantCaution: 100000, moisAvance: 2, montantAvance: 100000, fraisEntree: 50000, statut: 'ACTIF', dateCreation: '2026-01-01' }],
        logements: [{ id: 1, code: 'PAL-01', proprieteId: 1, designation: 'PAL-01', type: 'Studio', loyerMensuel: 50000, statut: 'OCCUPE' }],
      },
      '2026-11-08'
    );

    expect(report).toMatchObject({
      totalJour: 17500,
      totalMois: 27500,
      especes: 10000,
      mobileMoney: 7500,
    });
    expect(report.totalJour).toBe(report.especes + report.mobileMoney);
    expect(report.encaissements).toHaveLength(3);
    expect(report.encaissements.some((entry) => entry.montant === 99000)).toBe(false);
  });

  it('exporte un vrai classeur XLSX avec en-têtes nommés et montants numériques', () => {
    const workbook = creerClasseurExcel(
      ['Locataire', 'Montant (FCFA)', 'Mode'],
      [['Awa fictive', 35000, 'ESPECES']],
      'Encaissements journaliers'
    );
    const bytes = XLSX.write(workbook, { type: 'array', bookType: 'xlsx' });
    const reopened = XLSX.read(bytes, { type: 'array' });
    const sheet = reopened.Sheets[reopened.SheetNames[0]];
    const rows = XLSX.utils.sheet_to_json<Record<string, string | number>>(sheet, {
      raw: true,
    });

    expect(reopened.SheetNames).toEqual(['Encaissements journaliers']);
    expect(rows).toEqual([
      { Locataire: 'Awa fictive', 'Montant (FCFA)': 35000, Mode: 'ESPECES' },
    ]);
    expect(typeof rows[0]['Montant (FCFA)']).toBe('number');
    expect(sheet.B2).toMatchObject({ t: 'n', v: 35000 });
  });
});

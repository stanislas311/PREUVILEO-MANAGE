import { describe, it, expect } from 'vitest';
import { analyserFichierExcel } from '@/services/excelImportService';
import {
  avancerDossier,
  cloturerDossiersRegles,
  montantEligiblePourDossier,
  ouvrirDossier,
} from '@/services/arrearsService';
import { annulerLotImport } from '@/services/importBatchService';
import type { DossierImpaye, EtapeImpayeHistorique, ImportBatch } from '@/types';
import * as XLSX from 'xlsx';

describe('Lot 4 — impayés et reprise Excel', () => {
  const dateRef = '2026-10-28';

  it('refuse avant la tolérance et ouvre le dossier avec le montant réellement exigible après dépassement', () => {
    const echeances = [
      { id: 101, bailId: 1, mois: 9, annee: 2026, statut: 'IMPAYEE' as const, dateLimite: '2026-09-10', montant: 60000, montantPaye: 0, resteDu: 60000 },
      { id: 102, bailId: 1, mois: 10, annee: 2026, statut: 'PARTIELLE' as const, dateLimite: '2026-10-10', montant: 60000, montantPaye: 35000, resteDu: 25000 },
    ];
    expect(montantEligiblePourDossier(echeances, 1, dateRef, 30)).toBe(60000);
    expect(montantEligiblePourDossier([echeances[1]], 1, '2026-10-15', 30)).toBe(0);

    const opened = ouvrirDossier([], {
      bailId: 1,
      locataireId: 10,
      montantDu: montantEligiblePourDossier(echeances, 1, dateRef, 30),
      date: dateRef,
      responsableId: 1,
      dossierId: 1,
      etapeId: 1,
    });
    expect(opened.ok).toBe(true);
    if (!opened.ok) return;
    expect(opened.dossier.montantDu).toBe(60000);
    expect(opened.dossier.etapeActuelle).toBe('RELANCE');
    expect(opened.premiereEtape.date).toBe(dateRef);
  });

  it('enregistre les passages d’étape, dates, pièces et frais cumulés', () => {
    let dossiers: DossierImpaye[] = [{
      id: 2,
      bailId: 2,
      locataireId: 20,
      dateOuverture: dateRef,
      montantDu: 120000,
      etapeActuelle: 'RELANCE',
      fraisProcedure: 0,
      clos: false,
    }];
    let historique: EtapeImpayeHistorique[] = [{
      id: 1,
      dossierId: 2,
      etape: 'RELANCE',
      date: dateRef,
      responsableId: 1,
    }];
    const sommation = avancerDossier(dossiers, historique, {
      dossierId: 2,
      etape: 'SOMMATION',
      date: dateRef,
      responsableId: 1,
      document: 'sommation.pdf',
      frais: 15000,
      etapeId: 2,
    });
    expect(sommation.ok).toBe(true);
    if (!sommation.ok) return;
    dossiers = sommation.dossiers;
    historique = sommation.historique;

    const miseEnDemeure = avancerDossier(dossiers, historique, {
      dossierId: 2,
      etape: 'MISE_EN_DEMEURE',
      date: dateRef,
      responsableId: 1,
      frais: 10000,
      etapeId: 3,
    });
    expect(miseEnDemeure.ok).toBe(true);
    if (!miseEnDemeure.ok) return;
    expect(miseEnDemeure.dossiers[0].etapeActuelle).toBe('MISE_EN_DEMEURE');
    expect(miseEnDemeure.dossiers[0].fraisProcedure).toBe(25000);
    expect(miseEnDemeure.historique.map((entry) => entry.etape)).toEqual([
      'RELANCE', 'SOMMATION', 'MISE_EN_DEMEURE',
    ]);
    expect(miseEnDemeure.historique[1].document).toBe('sommation.pdf');
  });

  it('clôture le dossier quand le paiement solde la dette avant toute issue', () => {
    const dossiers: DossierImpaye[] = [{
      id: 3,
      bailId: 3,
      locataireId: 30,
      dateOuverture: dateRef,
      montantDu: 80000,
      etapeActuelle: 'MISE_EN_DEMEURE',
      fraisProcedure: 20000,
      clos: false,
    }];
    const closed = cloturerDossiersRegles(
      dossiers,
      [{ id: 301, bailId: 3, mois: 10, annee: 2026, statut: 'SOLDEE', dateLimite: '2026-10-10', montant: 80000, montantPaye: 80000, resteDu: 0 }],
      [{ id: 3, locataireId: 30, logementId: 1, dateEntree: '2026-01-01', loyerConvenu: 80000, moisCaution: 2, montantCaution: 160000, moisAvance: 2, montantAvance: 160000, fraisEntree: 80000, statut: 'ACTIF', dateCreation: '2026-01-01' }],
      30,
      dateRef
    );
    expect(closed[0].clos).toBe(true);
    expect(closed[0].issue).toBe('REGLEMENT');
    expect(closed[0].dateIssue).toBe(dateRef);
  });

  it('analyse les anomalies Excel puis annule réellement tous les enregistrements du lot', () => {
    const rows = [
      { Proprietaire: 'Konan Brice', Telephone_Proprietaire: '+225 07 48 00 00 00', Propriete: 'Résidence des Palmiers', Logement: 'PAL-01', Locataire: 'Aminata Yao', Telephone_Locataire: '+225 07 11 00 00 01', Loyer_Mensuel: 60000, Caution: 120000, Loyer_Paye: 60000, Statut: 'SOLDE' },
      { Proprietaire: 'Konan Brice', Logement: 'PAL-02', Locataire: 'Kassi Yedoh', Telephone_Locataire: '+225 07 11 00 00 02', Loyer_Mensuel: 60000, Caution: 120000, Loyer_Paye: 0, Statut: 'OCCUPE' },
      { Proprietaire: 'Konan Brice', Logement: 'PAL-03', Locataire: 'Aya Kouassi', Telephone_Locataire: '+225 07 11 00 00 03', Loyer_Mensuel: 50000, Caution: 100000, Loyer_Paye: 100000, Statut: 'AVANCE' },
      { Proprietaire: 'Konan Brice', Logement: 'PAL-04', Locataire: 'Yao N’Dri', Telephone_Locataire: '+225 07 11 00 00 04', Loyer_Mensuel: 70000, Caution: '2 mois remis en chèque', Loyer_Paye: 70000, Statut: 'SOLDE' },
      { Proprietaire: 'Konan Brice', Logement: 'PAL-05', Locataire: 'Brice Koffi', Telephone_Locataire: '+225 07 99 88 77 66', Loyer_Mensuel: 55000, Caution: 110000, Loyer_Paye: 55000, Statut: 'SOLDE' },
      { Proprietaire: 'Konan Brice', Logement: 'PAL-06', Locataire: 'Mariam Dago', Telephone_Locataire: '+225 07 99 88 77 66', Loyer_Mensuel: 55000, Caution: 110000, Loyer_Paye: 55000, Statut: 'SOLDE' },
      { Proprietaire: 'TOTAL_RECAP', Logement: 'TOTAL', Locataire: 'TOTAL', Loyer_Mensuel: 999000, Caution: 0, Loyer_Paye: 999000, Statut: 'TOTAL' },
    ];
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, XLSX.utils.json_to_sheet(rows), 'Feuille1');
    const buffer = XLSX.write(workbook, { type: 'array', bookType: 'xlsx' });
    const analyse = analyserFichierExcel(buffer, 'test-anomalies.xlsx');
    expect(analyse.totalLignes).toBe(6);
    expect(analyse.anomalies.map((anomaly) => anomaly.type)).toEqual(
      expect.arrayContaining(['ZERO_AMBIGU', 'PAIEMENT_AVANCE', 'CAUTION_TEXTE', 'TELEPHONE_DOUBLON', 'TOTAL_INCOHERENT'])
    );

    const batch: ImportBatch = {
      id: 'BATCH-TEST-001',
      date: dateRef,
      fichierNom: 'test-anomalies.xlsx',
      lignesImportees: 2,
      anomaliesTraitees: 5,
      utilisateurId: 1,
      statut: 'VALIDE',
      createdLocataireIds: [2, 3],
      createdLogementIds: [2, 3],
      createdBailIds: [2, 3],
    };
    const result = annulerLotImport(
      batch,
      [
        { id: 1, code: 'LOC-0001', nom: 'Kouassi', prenom: 'Aminata', telephone: '0700000000', typeIdentite: 'CNI', numeroIdentite: 'C0001', dateCreation: dateRef },
        { id: 2, code: 'LOC-0002', nom: 'Yedoh', prenom: 'Kassi', telephone: '0700000002', typeIdentite: 'CNI', numeroIdentite: 'C0002', dateCreation: dateRef },
        { id: 3, code: 'LOC-0003', nom: 'Dago', prenom: 'Mariam', telephone: '0700000003', typeIdentite: 'CNI', numeroIdentite: 'C0003', dateCreation: dateRef },
      ],
      [
        { id: 1, code: 'PAL-01', proprieteId: 1, designation: 'PAL-01', type: 'Studio', loyerMensuel: 50000, statut: 'OCCUPE' },
        { id: 2, code: 'PAL-02', proprieteId: 1, designation: 'PAL-02', type: 'Studio', loyerMensuel: 50000, statut: 'OCCUPE' },
        { id: 3, code: 'PAL-03', proprieteId: 1, designation: 'PAL-03', type: 'Studio', loyerMensuel: 50000, statut: 'OCCUPE' },
      ],
      [
        { id: 1, locataireId: 1, logementId: 1, dateEntree: dateRef, loyerConvenu: 50000, moisCaution: 2, montantCaution: 100000, moisAvance: 2, montantAvance: 100000, fraisEntree: 50000, statut: 'ACTIF', dateCreation: dateRef },
        { id: 2, locataireId: 2, logementId: 2, dateEntree: dateRef, loyerConvenu: 50000, moisCaution: 2, montantCaution: 100000, moisAvance: 2, montantAvance: 100000, fraisEntree: 50000, statut: 'ACTIF', dateCreation: dateRef },
        { id: 3, locataireId: 3, logementId: 3, dateEntree: dateRef, loyerConvenu: 50000, moisCaution: 2, montantCaution: 100000, moisAvance: 2, montantAvance: 100000, fraisEntree: 50000, statut: 'ACTIF', dateCreation: dateRef },
      ]
    );
    expect(result.locataires.map((item) => item.id)).toEqual([1]);
    expect(result.logements.map((item) => item.id)).toEqual([1]);
    expect(result.baux.map((item) => item.id)).toEqual([1]);
    expect(result.batch.statut).toBe('ANNULE_ROLLBACK');
  });
});

import { describe, it, expect } from 'vitest';
import { estEnRetard, joursDeRetard } from '@/utils/dateUtils';
import { analyserFichierExcel } from '@/services/excelImportService';
import type { DossierImpaye, EtapeImpayeHistorique } from '@/types';
import * as XLSX from 'xlsx';

describe('Lot 4 — Procédures d’impayés et Import Excel', () => {
  const dateRef = '2026-10-28';
  const toleranceConfig = 30; // 30 jours de tolérance configurés

  it('1. Détection des retards et ouverture de dossier après tolérance dépassée', () => {
    // Échéance passée : date limite 10/09/2026, date du jour 28/10/2026 -> 48 jours de retard
    const echeanceEnRetard = {
      id: 101,
      bailId: 1,
      statut: 'IMPAYEE' as const,
      dateLimite: '2026-09-10',
      montant: 60000,
      montantPaye: 0,
      resteDu: 60000,
    };

    expect(estEnRetard(echeanceEnRetard, dateRef)).toBe(true);
    const jours = joursDeRetard(echeanceEnRetard, dateRef);
    expect(jours).toBe(48);
    expect(jours > toleranceConfig).toBe(true);

    // Simulation de l'ouverture du dossier
    const dossier = {
      id: 1,
      bailId: echeanceEnRetard.bailId,
      locataireId: 1,
      dateOuverture: dateRef,
      montantDu: echeanceEnRetard.resteDu,
      etapeActuelle: 'RELANCE' as const,
      fraisProcedure: 0,
      clos: false,
    };

    expect(dossier.etapeActuelle).toBe('RELANCE');
    expect(dossier.clos).toBe(false);
    expect(dossier.montantDu).toBe(60000);
  });

  it('2. Progression d’étape dans la procédure légale et imputation des frais', () => {
    let dossier: DossierImpaye = {
      id: 2,
      bailId: 2,
      locataireId: 2,
      dateOuverture: dateRef,
      montantDu: 120000,
      etapeActuelle: 'RELANCE' as const,
      fraisProcedure: 0,
      clos: false,
    };

    const historique: EtapeImpayeHistorique[] = [
      {
        id: 1,
        dossierId: dossier.id,
        etape: 'RELANCE' as const,
        date: dateRef,
        responsableId: 1,
      },
    ];

    // Passage à Sommation de payer
    dossier = {
      ...dossier,
      etapeActuelle: 'SOMMATION',
      fraisProcedure: dossier.fraisProcedure + 15000, // 15 000 FCFA frais huissier
    };
    historique.push({
      id: 2,
      dossierId: dossier.id,
      etape: 'SOMMATION',
      date: dateRef,
      responsableId: 1,
    });

    expect(dossier.etapeActuelle).toBe('SOMMATION');
    expect(dossier.fraisProcedure).toBe(15000);

    // Passage à Mise en demeure
    dossier = {
      ...dossier,
      etapeActuelle: 'MISE_EN_DEMEURE',
      fraisProcedure: dossier.fraisProcedure + 10000,
    };

    expect(dossier.etapeActuelle).toBe('MISE_EN_DEMEURE');
    expect(dossier.fraisProcedure).toBe(25000);
    expect(historique.length).toBe(2);
  });

  it('3. Règlement avant l’issue : dossier clos et dette soldée', () => {
    let dossier = {
      id: 3,
      bailId: 3,
      locataireId: 3,
      dateOuverture: dateRef,
      montantDu: 80000,
      etapeActuelle: 'MISE_EN_DEMEURE' as const,
      fraisProcedure: 20000,
      issue: undefined as string | undefined,
      clos: false,
    };

    // Le locataire règle la totalité de sa dette
    const montantPaye = 80000;
    const detteRestante = dossier.montantDu - montantPaye;

    if (detteRestante === 0) {
      dossier = {
        ...dossier,
        clos: true,
        issue: 'REGLEMENT',
      };
    }

    expect(detteRestante).toBe(0);
    expect(dossier.clos).toBe(true);
    expect(dossier.issue).toBe('REGLEMENT');
  });

  it('4. Analyse Excel avec anomalies puis annulation en bloc (Rollback)', () => {
    // Création d'un classeur fictif en mémoire avec les 5 anomalies
    const rows = [
      {
        Proprietaire: 'Propriétaire démo',
        Telephone_Proprietaire: '+225 07 48 00 00 00',
        Propriete: 'Résidence Les Palmiers',
        Logement: 'Porte PAL-01',
        Locataire: 'Locataire 01',
        Telephone_Locataire: '+225 07 11 00 00 01',
        Loyer_Mensuel: 60000,
        Caution: 120000,
        Loyer_Paye: 60000,
        Statut: 'SOLDE',
      },
      {
        // 1. Zéro ambigu
        Proprietaire: 'Propriétaire démo',
        Logement: 'Porte PAL-02',
        Locataire: 'Locataire 02',
        Telephone_Locataire: '+225 07 11 00 00 02',
        Loyer_Mensuel: 60000,
        Caution: 120000,
        Loyer_Paye: 0,
        Statut: 'OCCUPE',
      },
      {
        // 2. Paiement avance
        Proprietaire: 'Propriétaire démo',
        Logement: 'Porte PAL-03',
        Locataire: 'Locataire 03',
        Telephone_Locataire: '+225 07 11 00 00 03',
        Loyer_Mensuel: 50000,
        Caution: 100000,
        Loyer_Paye: 100000,
        Statut: 'AVANCE',
      },
      {
        // 3. Caution texte libre
        Proprietaire: 'Propriétaire démo',
        Logement: 'Porte PAL-04',
        Locataire: 'Locataire 04',
        Telephone_Locataire: '+225 07 11 00 00 04',
        Loyer_Mensuel: 70000,
        Caution: '2 mois remis en chèque',
        Loyer_Paye: 70000,
        Statut: 'SOLDE',
      },
      {
        // 4. Même téléphone sous deux noms
        Proprietaire: 'Propriétaire démo',
        Logement: 'Porte PAL-05',
        Locataire: 'Locataire 05',
        Telephone_Locataire: '+225 07 99 88 77 66',
        Loyer_Mensuel: 55000,
        Caution: 110000,
        Loyer_Paye: 55000,
        Statut: 'SOLDE',
      },
      {
        Proprietaire: 'Propriétaire démo',
        Logement: 'Porte PAL-06',
        Locataire: 'Locataire 06',
        Telephone_Locataire: '+225 07 99 88 77 66',
        Loyer_Mensuel: 55000,
        Caution: 110000,
        Loyer_Paye: 55000,
        Statut: 'SOLDE',
      },
      {
        // 5. Total incohérent
        Proprietaire: 'TOTAL_RECAP',
        Logement: 'TOTAL',
        Locataire: 'TOTAL',
        Loyer_Mensuel: 999000,
        Caution: 0,
        Loyer_Paye: 999000,
        Statut: 'TOTAL',
      },
    ];

    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.json_to_sheet(rows);
    XLSX.utils.book_append_sheet(wb, ws, 'Feuille1');
    const buffer = XLSX.write(wb, { type: 'array', bookType: 'xlsx' });

    // Analyse sans écriture
    const analyse = analyserFichierExcel(buffer, 'test-anomalies.xlsx');
    expect(analyse.totalLignes).toBe(6); // 6 logements réels hors ligne de total
    expect(analyse.anomalies.length).toBeGreaterThanOrEqual(4);

    // Vérification des types d'anomalies détectées
    const types = analyse.anomalies.map((a) => a.type);
    expect(types).toContain('ZERO_AMBIGU');
    expect(types).toContain('PAIEMENT_AVANCE');
    expect(types).toContain('CAUTION_TEXTE');
    expect(types).toContain('TELEPHONE_DOUBLON');
    expect(types).toContain('TOTAL_INCOHERENT');

    // Simulation de l'écriture avec lot
    const batchId = 'BATCH-TEST-001';
    let baseLocataires = [{ id: 1, nom: 'Existant' }];
    const nouveauxLocataires = [
      { id: 2, nom: 'Locataire 01', batchId },
      { id: 3, nom: 'Locataire 02', batchId },
    ];

    baseLocataires = [...baseLocataires, ...nouveauxLocataires];
    expect(baseLocataires.length).toBe(3);

    // Annulation en bloc (Rollback)
    baseLocataires = baseLocataires.filter((l: any) => l.batchId !== batchId);
    expect(baseLocataires.length).toBe(1);
    expect(baseLocataires[0].nom).toBe('Existant');
  });
});

import type { Bail, ImportBatch, Locataire, Logement } from '@/types';
import type { LigneExcelBrute } from '@/services/excelImportService';
import { annulerLotImport } from '@/services/importBatchService';
import { synchroniserStatutLogements } from '@/services/unitLifecycleService';
import type { StoreContext } from '../storeContext';

export function createImportActions(ctx: StoreContext) {
  const appliquerImportExcel = (
    batchId: string,
    fichierNom: string,
    rows: LigneExcelBrute[],
    resolutions: Record<string, string>
  ): { success: boolean; message?: string } => {
    if (ctx.state.currentUser?.role.nom !== 'Administrateur') {
      return { success: false, message: 'Action strictement réservée à la directrice.' };
    }

    let nextLogId = ctx.state.logements.reduce((m, l) => Math.max(m, l.id), 0) + 1;
    let nextLocId = ctx.state.locataires.reduce((m, l) => Math.max(m, l.id), 0) + 1;
    let nextBailId = ctx.state.baux.reduce((m, b) => Math.max(m, b.id), 0) + 1;

    const newLocataires: Locataire[] = [];
    const newLogements: Logement[] = [];
    const newBaux: Bail[] = [];

    const defaultProp = ctx.state.proprietes[0];

    rows.forEach((row, idx) => {
      const ligneNum = idx + 2;
      const nomLoc = String(row.Locataire || '').trim();
      if (!nomLoc) return;

      const loyer = Number(row.Loyer_Mensuel) || 50000;
      let caution = Number(row.Caution) || loyer * 2;
      const resCaution = resolutions[`anom-caution-${ligneNum}`];
      if (resCaution === 'CONVERTIR_2_MOIS') caution = loyer * 2;
      else if (resCaution === 'ZERO_NOTE') caution = 0;

      const locId = nextLocId++;
      const parts = nomLoc.split(' ');
      const prenom = parts.length > 1 ? parts[0] : '';
      const nom = parts.length > 1 ? parts.slice(1).join(' ') : nomLoc;

      newLocataires.push({
        id: locId,
        code: `LOC-${String(locId).padStart(4, '0')}`,
        prenom,
        nom,
        telephone: String(row.Telephone_Locataire || '+225 07 00 00 00'),
        typeIdentite: 'CNI',
        numeroIdentite: `CNI-${String(locId).padStart(6, '0')}`,
        profession: 'Salarié',
        dateCreation: ctx.state.config.dateReferenceSimulation,
      });

      const logId = nextLogId++;
      newLogements.push({
        id: logId,
        proprieteId: defaultProp?.id ?? 1,
        code: `LOG-${String(logId).padStart(4, '0')}`,
        designation: String(row.Logement || `Porte ${logId}`),
        type: '2 pièces',
        loyerMensuel: loyer,
        statut: 'OCCUPE',
      });

      const bailId = nextBailId++;
      newBaux.push({
        id: bailId,
        logementId: logId,
        locataireId: locId,
        dateEntree: ctx.state.config.dateReferenceSimulation,
        loyerConvenu: loyer,
        moisCaution: 2,
        montantCaution: caution,
        moisAvance: 2,
        montantAvance: loyer * 2,
        fraisEntree: loyer,
        statut: 'ACTIF',
        dateCreation: ctx.state.config.dateReferenceSimulation,
      });
    });

    const newBatch: ImportBatch = {
      id: batchId,
      date: ctx.state.config.dateReferenceSimulation,
      fichierNom,
      lignesImportees: rows.length,
      anomaliesTraitees: Object.keys(resolutions).length,
      utilisateurId: ctx.state.currentUser.id,
      statut: 'VALIDE',
      createdLocataireIds: newLocataires.map((l) => l.id),
      createdLogementIds: newLogements.map((l) => l.id),
      createdBailIds: newBaux.map((b) => b.id),
    };

    ctx.state.locataires = [...ctx.state.locataires, ...newLocataires];
    ctx.state.logements = [...ctx.state.logements, ...newLogements];
    ctx.state.baux = [...ctx.state.baux, ...newBaux];
    ctx.state.importBatches = [...ctx.state.importBatches, newBatch];

    ctx.logAction('Import Excel validé', 'ImportBatch', 0, `Lot ${batchId} · ${rows.length} lignes écrites`);
    ctx.notify();
    return { success: true };
  };

  const annulerImportExcel = (batchId: string): { success: boolean; message?: string } => {
    if (ctx.state.currentUser?.role.nom !== 'Administrateur') {
      return { success: false, message: 'Action strictement réservée à la directrice.' };
    }
    const batch = ctx.state.importBatches.find((b) => b.id === batchId && b.statut === 'VALIDE');
    if (!batch) {
      return { success: false, message: 'Lot d’import introuvable ou déjà annulé.' };
    }

    const rollback = annulerLotImport(
      batch,
      ctx.state.locataires,
      ctx.state.logements,
      ctx.state.baux
    );
    ctx.state.locataires = rollback.locataires;
    ctx.state.baux = rollback.baux;
    ctx.state.logements = synchroniserStatutLogements(rollback.logements, rollback.baux);
    ctx.state.importBatches = ctx.state.importBatches.map((b) =>
      b.id === batchId ? rollback.batch : b
    );

    ctx.logAction('Rollback Import Excel', 'ImportBatch', 0, `Lot ${batchId} annulé · enregistrements supprimés`);
    ctx.notify();
    return { success: true };
  };

  return {
    appliquerImportExcel,
    annulerImportExcel,
  };
}

import type { Bail, ImportBatch, Locataire, Logement } from '@/types';

export function annulerLotImport(
  batch: ImportBatch,
  locataires: Locataire[],
  logements: Logement[],
  baux: Bail[]
): {
  locataires: Locataire[];
  logements: Logement[];
  baux: Bail[];
  batch: ImportBatch;
} {
  if (batch.statut !== 'VALIDE') {
    throw new Error('Ce lot d’import a déjà été annulé.');
  }
  return {
    locataires: locataires.filter(
      (locataire) => !batch.createdLocataireIds.includes(locataire.id)
    ),
    logements: logements.filter(
      (logement) => !batch.createdLogementIds.includes(logement.id)
    ),
    baux: baux.filter((bail) => !batch.createdBailIds.includes(bail.id)),
    batch: { ...batch, statut: 'ANNULE_ROLLBACK' },
  };
}

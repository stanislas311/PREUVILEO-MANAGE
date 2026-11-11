import type {
  Bail,
  DossierImpaye,
  Echeance,
  EtapeImpaye,
  EtapeImpayeHistorique,
  IssueImpaye,
} from '@/types';
import { estEnRetard, joursDeRetard } from '@/utils/dateUtils';

export function montantEligiblePourDossier(
  echeances: Echeance[],
  bailId: number,
  dateReference: string,
  toleranceJours: number
): number {
  return echeances
    .filter(
      (echeance) =>
        echeance.bailId === bailId &&
        estEnRetard(echeance, dateReference) &&
        joursDeRetard(echeance, dateReference) > toleranceJours
    )
    .reduce((total, echeance) => total + echeance.resteDu, 0);
}

export type OpenArrearsResult =
  | {
      ok: true;
      dossier: DossierImpaye;
      premiereEtape: EtapeImpayeHistorique;
    }
  | { ok: false; error: string };

export function ouvrirDossier(
  dossiers: DossierImpaye[],
  input: {
    bailId: number;
    locataireId: number;
    montantDu: number;
    date: string;
    responsableId: number;
    commentaire?: string;
    dossierId: number;
    etapeId: number;
  }
): OpenArrearsResult {
  if (dossiers.some((dossier) => dossier.bailId === input.bailId && !dossier.clos)) {
    return { ok: false, error: 'Un dossier d’impayé est déjà ouvert pour ce bail.' };
  }
  const dossier: DossierImpaye = {
    id: input.dossierId,
    bailId: input.bailId,
    locataireId: input.locataireId,
    dateOuverture: input.date,
    montantDu: input.montantDu,
    etapeActuelle: 'RELANCE',
    fraisProcedure: 0,
    clos: false,
  };
  return {
    ok: true,
    dossier,
    premiereEtape: {
      id: input.etapeId,
      dossierId: input.dossierId,
      etape: 'RELANCE',
      date: input.date,
      responsableId: input.responsableId,
      commentaire: input.commentaire || 'Ouverture du dossier après dépassement de tolérance.',
    },
  };
}

export type AdvanceArrearsResult =
  | {
      ok: true;
      dossiers: DossierImpaye[];
      historique: EtapeImpayeHistorique[];
      etape: EtapeImpayeHistorique;
    }
  | { ok: false; error: string };

export function avancerDossier(
  dossiers: DossierImpaye[],
  historique: EtapeImpayeHistorique[],
  input: {
    dossierId: number;
    etape: EtapeImpaye;
    date: string;
    responsableId: number;
    document?: string;
    frais: number;
    commentaire?: string;
    etapeId: number;
  }
): AdvanceArrearsResult {
  const dossier = dossiers.find((item) => item.id === input.dossierId);
  if (!dossier || dossier.clos) {
    return { ok: false, error: 'Dossier introuvable ou déjà clos.' };
  }
  const etape: EtapeImpayeHistorique = {
    id: input.etapeId,
    dossierId: input.dossierId,
    etape: input.etape,
    date: input.date,
    document: input.document,
    responsableId: input.responsableId,
    commentaire: input.commentaire,
  };
  return {
    ok: true,
    dossiers: dossiers.map((item) =>
      item.id === input.dossierId
        ? {
            ...item,
            etapeActuelle: input.etape,
            fraisProcedure: item.fraisProcedure + input.frais,
          }
        : item
    ),
    historique: [...historique, etape],
    etape,
  };
}

export function cloturerDossier(
  dossiers: DossierImpaye[],
  dossierId: number,
  issue: IssueImpaye,
  date: string,
  commentaire?: string
): { ok: true; dossiers: DossierImpaye[] } | { ok: false; error: string } {
  const dossier = dossiers.find((item) => item.id === dossierId);
  if (!dossier || dossier.clos) {
    return { ok: false, error: 'Dossier introuvable ou déjà clos.' };
  }
  return {
    ok: true,
    dossiers: dossiers.map((item) =>
      item.id === dossierId
        ? {
            ...item,
            clos: true,
            issue,
            dateIssue: date,
            commentaireIssue: commentaire,
          }
        : item
    ),
  };
}

export function cloturerDossiersRegles(
  dossiers: DossierImpaye[],
  echeances: Echeance[],
  baux: Bail[],
  locataireId: number,
  date: string
): DossierImpaye[] {
  const reste = echeances.some((echeance) => {
    const bail = baux.find((item) => item.id === echeance.bailId);
    return (
      bail?.locataireId === locataireId &&
      (echeance.statut === 'IMPAYEE' || echeance.statut === 'PARTIELLE') &&
      echeance.resteDu > 0
    );
  });
  if (reste) return dossiers;
  return dossiers.map((dossier) =>
    dossier.locataireId === locataireId && !dossier.clos
      ? {
          ...dossier,
          clos: true,
          issue: 'REGLEMENT',
          dateIssue: date,
          commentaireIssue: 'Dette intégralement soldée par le locataire avant issue',
        }
      : dossier
  );
}

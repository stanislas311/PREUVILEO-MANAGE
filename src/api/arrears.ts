import type { DossierImpaye, EtapeImpaye, IssueImpaye } from '@/types';
import { apiRequest } from './client';

const STAGES: EtapeImpaye[] = ['RELANCE', 'SOMMATION', 'MISE_EN_DEMEURE', 'HUISSIER', 'ISSUE'];
const ISSUES: IssueImpaye[] = [
  'REGLEMENT',
  'EXPULSION_SANS_RECOUVREMENT',
  'POURSUITE_EN_JUSTICE',
];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function integer(value: unknown, name: string): number {
  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed)) throw new Error(`Valeur entière API invalide : ${name}.`);
  return parsed;
}

function decodeDossier(value: unknown): DossierImpaye {
  if (
    !isRecord(value)
    || !STAGES.includes(value.current_stage as EtapeImpaye)
    || typeof value.opened_on !== 'string'
  ) {
    throw new Error('Données de dossier d’impayé API invalides.');
  }
  return {
    id: integer(value.id, 'id dossier'),
    bailId: integer(value.lease_id, 'id bail'),
    locataireId: integer(value.tenant_id, 'id locataire'),
    dateOuverture: value.opened_on.slice(0, 10),
    montantDu: integer(value.amount_due, 'montant dû'),
    etapeActuelle: value.current_stage as EtapeImpaye,
    fraisProcedure: 0,
    issue: ISSUES.includes(value.issue as IssueImpaye) ? value.issue as IssueImpaye : undefined,
    dateIssue: typeof value.issue_date === 'string' ? value.issue_date.slice(0, 10) : undefined,
    commentaireIssue: typeof value.issue_comment === 'string' ? value.issue_comment : undefined,
    clos: value.closed === true,
  };
}

export async function chargerDossiersImpayesApi(): Promise<DossierImpaye[]> {
  const dossiers = await apiRequest(
    '/arrears',
    (payload) => {
      if (!isRecord(payload) || !Array.isArray(payload.data)) {
        throw new Error('Réponse de liste des dossiers d’impayé API invalide.');
      }
      return payload.data.map(decodeDossier);
    },
  );
  if (!dossiers) throw new Error('Aucune liste de dossiers d’impayé reçue.');
  return dossiers;
}

export async function ouvrirDossierImpayeApi(
  leaseId: number,
  openedOn: string,
): Promise<DossierImpaye> {
  const dossier = await apiRequest(
    '/arrears',
    (payload) => {
      if (!isRecord(payload) || !('data' in payload)) {
        throw new Error('Réponse d’ouverture du dossier API invalide.');
      }
      return decodeDossier(payload.data);
    },
    { method: 'POST', body: JSON.stringify({ leaseId, openedOn }) },
  );
  if (!dossier) throw new Error('Aucun dossier retourné après ouverture.');
  return dossier;
}

export async function avancerDossierImpayeApi(
  id: number,
  data: {
    stage: EtapeImpaye;
    stageDate: string;
    document?: string;
    comment?: string;
    issue?: IssueImpaye;
    issueDate?: string;
  },
): Promise<{ id: number; stage: EtapeImpaye; closed: boolean }> {
  const result = await apiRequest(
    `/arrears/${id}/stage`,
    (payload) => {
      if (!isRecord(payload) || !isRecord(payload.data) || !STAGES.includes(payload.data.stage as EtapeImpaye)) {
        throw new Error('Réponse de mise à jour du dossier API invalide.');
      }
      return {
        id: integer(payload.data.id, 'id dossier'),
        stage: payload.data.stage as EtapeImpaye,
        closed: payload.data.closed === true,
      };
    },
    { method: 'PATCH', body: JSON.stringify(data) },
  );
  if (!result) throw new Error('Aucun résultat retourné après mise à jour du dossier.');
  return result;
}

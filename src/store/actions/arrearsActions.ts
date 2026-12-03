import type { EtapeImpaye, IssueImpaye } from '@/types';
import {
  avancerDossier,
  cloturerDossier,
  montantEligiblePourDossier,
  ouvrirDossier,
} from '@/services/arrearsService';
import type { StoreContext } from '../storeContext';
import { isApiConfigured } from '@/api/client';
import {
  avancerDossierImpayeApi,
  chargerDossiersImpayesApi,
  ouvrirDossierImpayeApi,
} from '@/api/arrears';

export function createArrearsActions(ctx: StoreContext) {
  const chargerDossiersImpayes = async () => {
    if (!isApiConfigured()) return;
    ctx.state.dossiersImpayes = await chargerDossiersImpayesApi();
    ctx.state.etapesImpayes = [];
    ctx.notify();
  };

  const ouvrirDossierImpaye = async (data: {
    bailId: number;
    locataireId: number;
    montantDu: number;
    responsableId?: number;
    commentaire?: string;
  }): Promise<{ success: boolean; message?: string; dossierId?: number }> => {
    const dateOuverture = isApiConfigured()
      ? new Date().toISOString().slice(0, 10)
      : ctx.state.config.dateReferenceSimulation;
    if (isApiConfigured()) {
      try {
        const dossier = await ouvrirDossierImpayeApi(data.bailId, dateOuverture);
        ctx.state.dossiersImpayes = [dossier, ...ctx.state.dossiersImpayes];
        ctx.notify();
        return { success: true, dossierId: dossier.id };
      } catch (error) {
        return {
          success: false,
          message: error instanceof Error ? error.message : 'L’ouverture API du dossier a échoué.',
        };
      }
    }
    const montantEligible = montantEligiblePourDossier(
      ctx.state.echeances,
      data.bailId,
      dateOuverture,
      ctx.state.config.toleranceRetardJours
    );
    if (montantEligible <= 0) {
      return {
        success: false,
        message: 'Aucune échéance ne dépasse actuellement la tolérance paramétrée.',
      };
    }
    const nextId =
      ctx.state.dossiersImpayes.reduce((m, d) => Math.max(m, d.id), 0) + 1;
    const respId = data.responsableId ?? ctx.state.currentUser?.id ?? 1;
    const nextEtapeId =
      ctx.state.etapesImpayes.reduce((m, e) => Math.max(m, e.id), 0) + 1;
    const result = ouvrirDossier(ctx.state.dossiersImpayes, {
      bailId: data.bailId,
      locataireId: data.locataireId,
      montantDu: montantEligible,
      date: dateOuverture,
      responsableId: respId,
      commentaire: data.commentaire,
      dossierId: nextId,
      etapeId: nextEtapeId,
    });
    if (!result.ok) return { success: false, message: result.error };
    ctx.state.dossiersImpayes = [...ctx.state.dossiersImpayes, result.dossier];
    ctx.state.etapesImpayes = [...ctx.state.etapesImpayes, result.premiereEtape];

    ctx.logAction('Ouverture dossier impayé', 'DossierImpaye', nextId, `Bail #${data.bailId} · Montant: ${montantEligible} FCFA`);
    ctx.notify();
    return { success: true, dossierId: nextId };
  };

  const avancerEtapeImpaye = async (
    dossierId: number,
    data: {
      etape: EtapeImpaye;
      document?: string;
      frais?: number;
      commentaire?: string;
      responsableId?: number;
    }
  ): Promise<{ success: boolean; message?: string }> => {
    if ((data.etape === 'SOMMATION' || data.etape === 'HUISSIER') && ctx.state.currentUser?.role.nom !== 'Administrateur') {
      return { success: false, message: 'Seule la directrice est habilitée à valider une Sommation ou transmission à l’Huissier.' };
    }

    const respId = data.responsableId ?? ctx.state.currentUser?.id ?? 1;
    const dateActe = isApiConfigured()
      ? new Date().toISOString().slice(0, 10)
      : ctx.state.config.dateReferenceSimulation;
    const frais = Number(data.frais) || 0;
    if (isApiConfigured()) {
      if (frais > 0) {
        return { success: false, message: 'Les frais de procédure ne sont pas pris en charge par la route API.' };
      }
      if (data.etape === 'ISSUE') {
        return { success: false, message: 'Utilisez le formulaire de clôture pour enregistrer l’issue du dossier.' };
      }
      try {
        const updated = await avancerDossierImpayeApi(dossierId, {
          stage: data.etape,
          stageDate: dateActe,
          document: data.document,
          comment: data.commentaire,
        });
        ctx.state.dossiersImpayes = ctx.state.dossiersImpayes.map((dossier) =>
          dossier.id === dossierId
            ? { ...dossier, etapeActuelle: updated.stage, clos: updated.closed }
            : dossier
        );
        ctx.notify();
        return { success: true };
      } catch (error) {
        return {
          success: false,
          message: error instanceof Error ? error.message : 'La mise à jour API du dossier a échoué.',
        };
      }
    }

    const nextEtapeId =
      ctx.state.etapesImpayes.reduce((m, e) => Math.max(m, e.id), 0) + 1;
    const result = avancerDossier(
      ctx.state.dossiersImpayes,
      ctx.state.etapesImpayes,
      {
        dossierId,
        etape: data.etape,
        date: dateActe,
        responsableId: respId,
        document: data.document,
        frais,
        commentaire: data.commentaire,
        etapeId: nextEtapeId,
      }
    );
    if (!result.ok) return { success: false, message: result.error };
    ctx.state.dossiersImpayes = result.dossiers;
    ctx.state.etapesImpayes = result.historique;

    ctx.logAction('Étape procédure impayé', 'DossierImpaye', dossierId, `Passage à l'étape ${data.etape} · Frais: ${frais} FCFA`);
    ctx.notify();
    return { success: true };
  };

  const cloturerDossierImpaye = async (
    dossierId: number,
    data: { issue: IssueImpaye; commentaire?: string }
  ): Promise<{ success: boolean; message?: string }> => {
    const dateCloture = isApiConfigured()
      ? new Date().toISOString().slice(0, 10)
      : ctx.state.config.dateReferenceSimulation;
    if (isApiConfigured()) {
      try {
        const updated = await avancerDossierImpayeApi(dossierId, {
          stage: 'ISSUE',
          stageDate: dateCloture,
          issue: data.issue,
          issueDate: dateCloture,
          comment: data.commentaire,
        });
        ctx.state.dossiersImpayes = ctx.state.dossiersImpayes.map((dossier) =>
          dossier.id === dossierId
            ? {
                ...dossier,
                etapeActuelle: updated.stage,
                clos: updated.closed,
                issue: data.issue,
                dateIssue: dateCloture,
                commentaireIssue: data.commentaire,
              }
            : dossier
        );
        ctx.notify();
        return { success: true };
      } catch (error) {
        return {
          success: false,
          message: error instanceof Error ? error.message : 'La clôture API du dossier a échoué.',
        };
      }
    }
    const result = cloturerDossier(
      ctx.state.dossiersImpayes,
      dossierId,
      data.issue,
      dateCloture,
      data.commentaire
    );
    if (!result.ok) return { success: false, message: result.error };
    ctx.state.dossiersImpayes = result.dossiers;

    ctx.logAction('Clôture dossier impayé', 'DossierImpaye', dossierId, `Issue: ${data.issue} · ${data.commentaire || ''}`);
    ctx.notify();
    return { success: true };
  };

  return {
    chargerDossiersImpayes,
    ouvrirDossierImpaye,
    avancerEtapeImpaye,
    cloturerDossierImpaye,
  };
}

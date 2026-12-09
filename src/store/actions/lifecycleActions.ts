import type { Bail } from '@/types';
import { ensureEcheancesForMonth, type LeaseCreatePayload } from '@/services/leaseService';
import {
  attribuerLogementAtomic,
  libererLogementAtomic,
  type AttribuerLogementInput,
  type LibererLogementInput,
  type UnitLifecycleSnapshot,
} from '@/services/unitLifecycleService';
import type { StoreContext } from '../storeContext';
import { isApiConfigured } from '@/api/client';
import { attribuerLogementApi, convertirCandidatApi, libererLogementApi } from '@/api/unitLifecycle';
import { chargerEcheancesApi } from '@/api/dueDates';
import {
  chargerBauxApi,
  cloturerBailApi,
  creerBailApi,
  renouvelerBailApi,
  reviserLoyerApi,
} from '@/api/leases';
import { toast } from 'sonner';

function mergeById<T extends { id: number }>(current: T[], incoming: T[]): T[] {
  const merged = new Map(current.map((item) => [item.id, item]));
  for (const item of incoming) merged.set(item.id, item);
  return Array.from(merged.values());
}

export function createLifecycleActions(ctx: StoreContext) {
  const buildLifecycleSnapshot = (): UnitLifecycleSnapshot => ({
    logements: ctx.state.logements,
    proprietes: ctx.state.proprietes,
    locataires: ctx.state.locataires,
    candidats: ctx.state.candidats,
    baux: ctx.state.baux,
    echeances: ctx.state.echeances,
    cautions: ctx.state.cautions,
    paiements: ctx.state.paiements,
    quittances: ctx.state.quittances,
    affectations: ctx.state.affectations,
    avances: ctx.state.avances,
    fraisEntrees: ctx.state.fraisEntrees,
    travaux: ctx.state.travaux,
    moisClotures: ctx.state.moisClotures,
    journal: ctx.state.journal,
    prochainNumeroQuittance: ctx.state.config.prochainNumeroQuittance,
    dateReference: ctx.state.config.dateReferenceSimulation,
  });

  const applyLifecycleSnapshot = (next: UnitLifecycleSnapshot) => {
    ctx.state.logements = next.logements;
    ctx.state.locataires = next.locataires;
    ctx.state.candidats = next.candidats;
    ctx.state.baux = next.baux;
    ctx.state.echeances = next.echeances;
    ctx.state.cautions = next.cautions;
    ctx.state.paiements = next.paiements;
    ctx.state.quittances = next.quittances;
    ctx.state.affectations = next.affectations;
    ctx.state.avances = next.avances;
    ctx.state.fraisEntrees = next.fraisEntrees;
    ctx.state.journal = next.journal;
    ctx.state.config = {
      ...ctx.state.config,
      prochainNumeroQuittance: next.prochainNumeroQuittance,
    };
  };

  const attribuerLogement = async (
    input: Omit<AttribuerLogementInput, 'utilisateurId' | 'utilisateurNom'>
  ) => {
    const utilisateurId = ctx.state.currentUser?.id ?? 1;
    const utilisateurNom = ctx.state.currentUser
      ? `${ctx.state.currentUser.prenom} ${ctx.state.currentUser.nom}`
      : 'Système';
    if (isApiConfigured()) {
      try {
        const payload = { ...input, utilisateurId, utilisateurNom };
        const { candidatId, ...reste } = payload;
        const result = candidatId
          ? await convertirCandidatApi(candidatId, reste)
          : await attribuerLogementApi(payload);
        ctx.state.baux = mergeById(ctx.state.baux, [result.bail]);
        ctx.state.logements = mergeById(ctx.state.logements, [result.logement]);
        ctx.state.locataires = mergeById(ctx.state.locataires, [result.locataire]);
        ctx.state.echeances = [
          ...ctx.state.echeances.filter((echeance) => echeance.bailId !== result.bail.id),
          ...result.echeances,
        ];
        ctx.state.cautions = mergeById(ctx.state.cautions, [result.caution]);
        ctx.state.paiements = mergeById(ctx.state.paiements, result.paiements);
        ctx.state.quittances = mergeById(ctx.state.quittances, result.quittances);
        ctx.state.affectations = mergeById(ctx.state.affectations, result.affectations);
        ctx.state.avances = mergeById(ctx.state.avances, result.avances);
        if (result.fraisEntree) {
          ctx.state.fraisEntrees = mergeById(ctx.state.fraisEntrees, [result.fraisEntree]);
        }
        ctx.state.journal = mergeById(ctx.state.journal, result.journal);
        if (input.candidatId) {
          ctx.state.candidats = ctx.state.candidats.map((candidat) =>
            candidat.id === input.candidatId
              ? {
                  ...candidat,
                  transformeEnLocataire: true,
                  locataireId: result.locataire.id,
                }
              : candidat
          );
        }
        const dernierNumero = result.quittances.reduce(
          (max, quittance) => Math.max(max, quittance.numero),
          0
        );
        if (dernierNumero > 0) {
          ctx.state.config = {
            ...ctx.state.config,
            prochainNumeroQuittance: Math.max(
              ctx.state.config.prochainNumeroQuittance,
              dernierNumero + 1
            ),
          };
        }
        ctx.notify();
        return {
          success: true as const,
          bail: result.bail,
          logement: result.logement,
          locataire: result.locataire,
          candidat: input.candidatId
            ? ctx.state.candidats.find((candidat) => candidat.id === input.candidatId)
            : undefined,
          echeances: result.echeances,
          caution: result.caution,
          paiements: result.paiements,
          quittances: result.quittances,
        };
      } catch (error) {
        return {
          success: false as const,
          message: error instanceof Error
            ? error.message
            : "L'attribution n'a pas pu être enregistrée.",
        };
      }
    }
    const result = attribuerLogementAtomic(buildLifecycleSnapshot(), {
      ...input,
      utilisateurId,
      utilisateurNom,
    });
    if (!result.ok) {
      return { success: false as const, message: result.error };
    }
    applyLifecycleSnapshot(result.snapshot);
    ctx.notify();
    return {
      success: true as const,
      bail: result.bail,
      logement: result.logement,
      locataire: result.locataire,
      candidat: result.candidat,
      echeances: result.echeances,
      caution: result.caution,
      paiements: result.paiements,
      quittances: result.quittances,
    };
  };

  const libererLogement = async (
    input: Omit<LibererLogementInput, 'utilisateurId' | 'utilisateurNom'>
  ) => {
    const utilisateurId = ctx.state.currentUser?.id ?? 1;
    const utilisateurNom = ctx.state.currentUser
      ? `${ctx.state.currentUser.prenom} ${ctx.state.currentUser.nom}`
      : 'Système';
    if (isApiConfigured()) {
      try {
        const result = await libererLogementApi({
          ...input,
          utilisateurId,
          utilisateurNom,
        });
        ctx.state.baux = mergeById(ctx.state.baux, [result.bail]);
        ctx.state.logements = mergeById(ctx.state.logements, [result.logement]);
        if (result.caution) {
          ctx.state.cautions = mergeById(ctx.state.cautions, [result.caution]);
        }
        if (result.travauxRemiseEnEtat) {
          ctx.state.travaux = mergeById(ctx.state.travaux, [result.travauxRemiseEnEtat]);
        }
        ctx.state.journal = mergeById(ctx.state.journal, [result.journal]);
        try {
          const echeances = await chargerEcheancesApi({ leaseId: result.bail.id });
          ctx.state.echeances = [
            ...ctx.state.echeances.filter((echeance) => echeance.bailId !== result.bail.id),
            ...echeances,
          ];
        } catch {
          // Le bail et le logement restent à jour même si le rafraîchissement échoue.
        }
        ctx.notify();
        return {
          success: true as const,
          bail: result.bail,
          logement: result.logement,
          caution: result.caution,
          montantRestitue: result.montantRestitue,
          travauxDeduits: result.travauxDeduits,
          travauxRemiseEnEtat: result.travauxRemiseEnEtat,
          impayesSortie: result.impayesSortie,
          alerteImpayes: result.alerteImpayes,
        };
      } catch (error) {
        return {
          success: false as const,
          message: error instanceof Error
            ? error.message
            : "La libération n'a pas pu être enregistrée.",
        };
      }
    }
    const result = libererLogementAtomic(buildLifecycleSnapshot(), {
      ...input,
      utilisateurId,
      utilisateurNom,
    });
    if (!result.ok) {
      return { success: false as const, message: result.error };
    }
    applyLifecycleSnapshot(result.snapshot);
    ctx.notify();
    return {
      success: true as const,
      bail: result.bail,
      logement: result.logement,
      caution: result.caution,
      montantRestitue: result.montantRestitue,
      travauxDeduits: result.travauxDeduits,
      travauxRemiseEnEtat: result.travauxRemiseEnEtat,
      impayesSortie: result.impayesSortie,
      alerteImpayes: result.alerteImpayes,
    };
  };

  const addBail = async (
    payload: LeaseCreatePayload | Omit<Bail, 'id' | 'statut' | 'dateCreation'>
  ) => {
    if (isApiConfigured()) {
      const bailData = 'bail' in payload ? payload.bail : payload;
      const created = await creerBailApi(bailData);
      ctx.state.baux = [...ctx.state.baux, created];
      ctx.state.logements = ctx.state.logements.map((unit) =>
        unit.id === created.logementId ? { ...unit, statut: 'OCCUPE' } : unit
      );
      ctx.notify();
      toast.warning('Le bail est créé. Enregistrez ensuite les paiements et justificatifs d’entrée.');
      return created;
    }
    const bailData = 'bail' in payload ? payload.bail : payload;
    const result = await attribuerLogement({
      logementId: bailData.logementId,
      locataireId: bailData.locataireId,
      bail: {
        dateEntree: bailData.dateEntree,
        dateSortie: bailData.dateSortie,
        loyerConvenu: bailData.loyerConvenu,
        moisCaution: bailData.moisCaution,
        montantCaution: bailData.montantCaution,
        moisAvance: bailData.moisAvance,
        montantAvance: bailData.montantAvance,
        fraisEntree: bailData.fraisEntree,
      },
      modeVersementEntree: 'bail' in payload ? payload.modeVersementEntree : undefined,
      motifsQuittancesEntree:
        'bail' in payload ? payload.motifsQuittancesEntree : undefined,
      fraisEntreeSplit: 'bail' in payload ? payload.fraisEntreeSplit : undefined,
    });
    if (!result.success) {
      throw new Error(result.message);
    }
    return result.bail;
  };

  const chargerBaux = async () => {
    if (!isApiConfigured()) return;
    ctx.state.baux = await chargerBauxApi();
    ctx.notify();
  };

  const renouvelerBail = async (id: number, dateSortie: string) => {
    await renouvelerBailApi(id, dateSortie);
    await chargerBaux();
  };

  const reviserLoyer = async (
    id: number,
    input: { nouveauLoyer: number; dateEffet: string; motif: string }
  ): Promise<{ success: boolean; message?: string }> => {
    if (!Number.isSafeInteger(input.nouveauLoyer) || input.nouveauLoyer <= 0) {
      return { success: false, message: 'Le nouveau loyer doit être un montant positif.' };
    }
    if (!/^\d{4}-\d{2}-01$/.test(input.dateEffet)) {
      return { success: false, message: 'La date d’effet doit être le premier jour du mois.' };
    }
    if (!input.motif.trim()) {
      return { success: false, message: 'Le motif de la révision est obligatoire.' };
    }
    if (isApiConfigured()) {
      try {
        const revision = await reviserLoyerApi(id, input);
        ctx.state.baux = ctx.state.baux.map((bail) =>
          bail.id === id ? { ...bail, loyerConvenu: revision.nouveauLoyer } : bail
        );
        ctx.notify();
        return { success: true };
      } catch (error) {
        return {
          success: false,
          message: error instanceof Error ? error.message : 'La révision du loyer a échoué.',
        };
      }
    }
    const bail = ctx.state.baux.find((item) => item.id === id);
    if (!bail) return { success: false, message: 'Bail introuvable.' };
    if (bail.statut !== 'ACTIF') return { success: false, message: 'Seul un bail actif peut être révisé.' };
    const ancienLoyer = bail.loyerConvenu;
    ctx.state.baux = ctx.state.baux.map((item) =>
      item.id === id ? { ...item, loyerConvenu: input.nouveauLoyer } : item
    );
    ctx.logAction(
      'Révision loyer',
      'Bail',
      id,
      `Ancien ${ancienLoyer} FCFA, nouveau ${input.nouveauLoyer} FCFA, effet ${input.dateEffet}, motif ${input.motif.trim()}`
    );
    ctx.notify();
    return { success: true };
  };

  const cloturerBail = async (id: number, dateSortie?: string) => {
    await cloturerBailApi(id, dateSortie);
    await chargerBaux();
    if (isApiConfigured()) {
      const closed = ctx.state.baux.find((lease) => lease.id === id);
      if (closed) {
        ctx.state.logements = ctx.state.logements.map((unit) =>
          unit.id === closed.logementId ? { ...unit, statut: 'VACANT' } : unit
        );
        ctx.notify();
      }
    }
  };

  const ensureMonthOpen = (mois?: number, annee?: number) => {
    if (isApiConfigured()) return 0;
    const [yDef, mDef] = ctx.state.config.dateReferenceSimulation.split('-').map(Number);
    const m = mois ?? mDef;
    const y = annee ?? yDef;
    const nextId = ctx.state.echeances.reduce((mx, e) => Math.max(mx, e.id), 0) + 1;
    const res = ensureEcheancesForMonth(ctx.state.baux, ctx.state.echeances, m, y, nextId);
    if (res.added > 0) {
      ctx.state.echeances = res.echeances;
      ctx.logAction('Ouverture de mois', 'Echeance', 0, `${res.added} échéance(s) ${m}/${y}`);
      ctx.notify();
    }
    return res.added;
  };

  return {
    buildLifecycleSnapshot,
    applyLifecycleSnapshot,
    attribuerLogement,
    libererLogement,
    addBail,
    chargerBaux,
    renouvelerBail,
    reviserLoyer,
    cloturerBail,
    ensureMonthOpen,
  };
}

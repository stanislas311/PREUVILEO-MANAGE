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
import {
  chargerBauxApi,
  cloturerBailApi,
  creerBailApi,
  renouvelerBailApi,
} from '@/api/leases';
import { toast } from 'sonner';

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

  const attribuerLogement = (
    input: Omit<AttribuerLogementInput, 'utilisateurId' | 'utilisateurNom'>
  ) => {
    const utilisateurId = ctx.state.currentUser?.id ?? 1;
    const utilisateurNom = ctx.state.currentUser
      ? `${ctx.state.currentUser.prenom} ${ctx.state.currentUser.nom}`
      : 'Système';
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

  const libererLogement = (
    input: Omit<LibererLogementInput, 'utilisateurId' | 'utilisateurNom'>
  ) => {
    const utilisateurId = ctx.state.currentUser?.id ?? 1;
    const utilisateurNom = ctx.state.currentUser
      ? `${ctx.state.currentUser.prenom} ${ctx.state.currentUser.nom}`
      : 'Système';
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
      toast.warning('Le bail est créé sur le serveur; les paiements, quittances et justificatifs financiers d’entrée restent à enregistrer.');
      return created;
    }
    const bailData = 'bail' in payload ? payload.bail : payload;
    const result = attribuerLogement({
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
    cloturerBail,
    ensureMonthOpen,
  };
}

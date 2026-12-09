import type { ModePaiement, Travaux, Versement } from '@/types';
import {
  computeOwnerStatement,
  statementToVersement,
} from '@/services/disbursementService';
import {
  accordProprietaireRequis,
  calculateFrozenMonthTotals,
  correctFrozenMonthTotals,
  isMonthClosed,
  validerVersementAutorise,
  validateWorkAllocation,
  type FrozenMonthTotals,
} from '@/services/lot3AccountingService';
import type { StoreContext } from '../storeContext';
import { isApiConfigured } from '@/api/client';
import {
  chargerVersementsApi,
  cloturerMoisApi,
  genererVersementApi,
  validerVersementApi,
} from '@/api/disbursements';
import { chargerTravauxApi, creerTravauxApi, modifierTravauxApi } from '@/api/works';

export function createAccountingActions(ctx: StoreContext) {
  const chargerTravaux = async (): Promise<void> => {
    if (!isApiConfigured()) return;
    ctx.state.travaux = await chargerTravauxApi();
    ctx.notify();
  };

  const actualiserVersementsMois = async (mois: number, annee: number): Promise<Versement[]> => {
    if (isApiConfigured()) {
      ctx.state.versements = await chargerVersementsApi(mois, annee);
      ctx.notify();
      return ctx.state.versements.filter(
        (versement) => versement.moisConcerne === mois && versement.anneeConcernee === annee
      );
    }
    return genererVersementsMois(mois, annee);
  };

  const genererVersementsMois = async (mois: number, annee: number): Promise<Versement[]> => {
    if (isApiConfigured()) {
      const current = await actualiserVersementsMois(mois, annee);
      const existingProperties = new Set(current.map((versement) => versement.proprieteId));
      for (const property of ctx.state.proprietes.filter((item) => !item.archive)) {
        const owner = ctx.state.proprietaires.find((item) => item.id === property.proprietaireId);
        if (owner?.estRamiaGroup || existingProperties.has(property.id)) continue;
        const generated = await genererVersementApi(property.id, mois, annee);
        existingProperties.add(generated.proprieteId);
      }
      return actualiserVersementsMois(mois, annee);
    }
    const dateRef = ctx.state.config.dateReferenceSimulation;
    let nextId = ctx.state.versements.reduce((m, v) => Math.max(m, v.id), 0) + 1;
    const isClosed = ctx.state.moisClotures.some((c) => c.mois === mois && c.annee === annee);
    let hasChanges = false;
    const updatedVersements = [...ctx.state.versements];

    for (const prop of ctx.state.proprietes.filter((p) => !p.archive)) {
      const owner = ctx.state.proprietaires.find((o) => o.id === prop.proprietaireId);
      if (!owner || owner.estRamiaGroup) continue;

      const existingIndex = updatedVersements.findIndex(
        (v) =>
          v.proprieteId === prop.id &&
          v.moisConcerne === mois &&
          v.anneeConcernee === annee
      );

      // Si le mois est clôturé ou que le versement a déjà été validé ('VERSE'), on le conserve figé
      if (existingIndex >= 0 && (isClosed || updatedVersements[existingIndex].statut === 'VERSE')) {
        continue;
      }

      const st = computeOwnerStatement({
        proprietaire: owner,
        propriete: prop,
        mois,
        annee,
        logements: ctx.state.logements,
        baux: ctx.state.baux,
        echeances: ctx.state.echeances,
        travaux: ctx.state.travaux,
        mandats: ctx.state.mandats,
        dateRef,
      });

      if (existingIndex >= 0) {
        // Mise à jour du versement A_VERSER existant avec les données réelles actuelles (loyers, frais, travaux)
        const prev = updatedVersements[existingIndex];
        if (
          prev.loyersEncaisses !== st.loyersEncaisses ||
          prev.fraisAgence !== st.fraisAgence ||
          prev.montantTravaux !== st.montantTravaux ||
          prev.montantAVerser !== st.montantAVerser ||
          prev.tauxApplique !== st.tauxApplique
        ) {
          updatedVersements[existingIndex] = {
            ...prev,
            loyersEncaisses: st.loyersEncaisses,
            fraisAgence: st.fraisAgence,
            montantTravaux: st.montantTravaux,
            montantAVerser: st.montantAVerser,
            tauxApplique: st.tauxApplique,
          };
          hasChanges = true;
        }
      } else {
        const v = statementToVersement(st, nextId++);
        if (v) {
          updatedVersements.push(v);
          hasChanges = true;
        }
      }
    }

    if (hasChanges) {
      ctx.state.versements = updatedVersements;
      ctx.logAction('Génération versements', 'Versement', 0, `Calcul dynamique, ${mois}/${annee}`);
      ctx.notify();
    }
    return updatedVersements.filter(
      (v) => v.moisConcerne === mois && v.anneeConcernee === annee
    );
  };

  const validerVersement = async (
    versementId: number,
    data: { dateVersement: string; mode: ModePaiement | 'VIREMENT' | 'CHEQUE'; reference?: string }
  ): Promise<{ success: boolean; message?: string }> => {
    if (isApiConfigured()) {
      try {
        const updated = await validerVersementApi(versementId, data);
        ctx.state.versements = ctx.state.versements.map((item) =>
          item.id === versementId ? updated : item
        );
        ctx.notify();
        return { success: true };
      } catch {
        return {
          success: false,
          message: 'Enregistrement du versement impossible. Réessayez plus tard.',
        };
      }
    }
    const result = validerVersementAutorise(
      ctx.state.versements,
      versementId,
      data,
      ctx.state.currentUser?.role.nom,
      ctx.state.currentUser?.id
    );
    if (!result.ok) return { success: false, message: result.error };
    ctx.state.versements = result.versements;
    ctx.logAction('Versement validé', 'Versement', versementId, `${data.mode}, ${data.dateVersement}`);
    ctx.notify();
    return { success: true };
  };

  const controlerAccordTravaux = (data: Omit<Travaux, 'id'>): string | null => {
    const seuil = ctx.state.config.seuilAccordTravauxFCFA ?? 0;
    if (!accordProprietaireRequis(data.montant, seuil) || data.accordProprietaire) return null;
    return seuil > 0
      ? `Accord du propriétaire requis pour tout montant égal ou supérieur à ${seuil} FCFA.`
      : 'Accord du propriétaire requis pour tous les travaux.';
  };

  const addTravaux = async (
    data: Omit<Travaux, 'id'>
  ): Promise<{ success: boolean; message?: string; travaux?: Travaux }> => {
    if (isApiConfigured()) {
      try {
        const t = await creerTravauxApi(data);
        ctx.state.travaux = [...ctx.state.travaux, t];
        ctx.notify();
        return { success: true, travaux: t };
      } catch (error) {
        return {
          success: false,
          message: error instanceof Error ? error.message : 'Enregistrement des travaux impossible.',
        };
      }
    }
    const validation = validateWorkAllocation(data, ctx.state.baux);
    if (!validation.ok) return { success: false, message: validation.error };
    if (isMonthClosed(ctx.state.moisClotures, data.date)) {
      return {
        success: false,
        message: 'Ce mois est clôturé. Utilisez la correction contrôlée avec un motif.',
      };
    }
    const accordError = controlerAccordTravaux(data);
    if (accordError) return { success: false, message: accordError };
    const t: Travaux = {
      ...data,
      id: ctx.state.travaux.reduce((m, x) => Math.max(m, x.id), 0) + 1,
      montant: Math.round(data.montant),
    };
    ctx.state.travaux = [...ctx.state.travaux, t];
    ctx.logAction('Enregistrement travaux', 'Travaux', t.id, `${t.description}, ${t.montant} FCFA`);
    ctx.notify();
    return { success: true, travaux: t };
  };

  const updateTravaux = async (
    id: number,
    data: Omit<Travaux, 'id'>
  ): Promise<{ success: boolean; message?: string; travaux?: Travaux }> => {
    if (isApiConfigured()) {
      try {
        const t = await modifierTravauxApi(id, data);
        ctx.state.travaux = ctx.state.travaux.map((item) => (item.id === id ? t : item));
        ctx.notify();
        return { success: true, travaux: t };
      } catch (error) {
        return {
          success: false,
          message: error instanceof Error ? error.message : 'Modification des travaux impossible.',
        };
      }
    }
    const existing = ctx.state.travaux.find((t) => t.id === id);
    if (!existing) return { success: false, message: 'Ordre de travail introuvable.' };
    const validation = validateWorkAllocation(data, ctx.state.baux);
    if (!validation.ok) return { success: false, message: validation.error };
    if (
      isMonthClosed(ctx.state.moisClotures, data.date) ||
      isMonthClosed(ctx.state.moisClotures, existing.date)
    ) {
      return {
        success: false,
        message: 'Ce mois est clôturé. Utilisez la correction contrôlée avec un motif.',
      };
    }
    const accordError = controlerAccordTravaux(data);
    if (accordError) return { success: false, message: accordError };
    const updated: Travaux = {
      ...existing,
      ...data,
      id,
      montant: Math.round(data.montant),
    };
    ctx.state.travaux = ctx.state.travaux.map((t) => (t.id === id ? updated : t));
    ctx.logAction(
      'Modification travaux',
      'Travaux',
      updated.id,
      `${updated.description}, ${updated.montant} FCFA`
    );
    ctx.notify();
    return { success: true, travaux: updated };
  };

  const cloturerMois = async (
    mois: number,
    annee: number,
  ): Promise<{ success: boolean; message?: string }> => {
    if (isApiConfigured()) {
      try {
        await cloturerMoisApi(mois, annee);
        ctx.notify();
        return { success: true };
      } catch (error) {
        return {
          success: false,
          message: error instanceof Error ? error.message : 'La clôture du mois a échoué.',
        };
      }
    }
    if (ctx.state.moisClotures.some((c) => c.mois === mois && c.annee === annee)) {
      return { success: false, message: 'Mois déjà clôturé.' };
    }
    const totauxFiges = calculateFrozenMonthTotals(ctx.state.echeances, mois, annee);
    ctx.state.moisClotures = [
      ...ctx.state.moisClotures,
      {
        mois,
        annee,
        dateCloture: ctx.state.config.dateReferenceSimulation,
        utilisateurId: ctx.state.currentUser?.id ?? 1,
        totauxFiges,
      },
    ];
    genererVersementsMois(mois, annee);
    ctx.logAction(
      'Clôture de mois',
      'Mois',
      0,
      `${mois}/${annee}, attendu ${totauxFiges.attendu}, encaissé ${totauxFiges.encaisse}`
    );
    ctx.notify();
    return { success: true };
  };

  const corrigerMoisCloture = (
    mois: number,
    annee: number,
    motif: string,
    totaux: FrozenMonthTotals
  ): { success: boolean; message?: string } => {
    if (isApiConfigured()) {
      return { success: false, message: 'La correction d’une clôture est indisponible pour le moment.' };
    }
    const index = ctx.state.moisClotures.findIndex(
      (closure) => closure.mois === mois && closure.annee === annee
    );
    const result = correctFrozenMonthTotals(
      ctx.state.moisClotures[index],
      totaux,
      motif,
      ctx.state.currentUser?.role.nom
    );
    if (!result.ok) return { success: false, message: result.error };
    ctx.state.moisClotures = ctx.state.moisClotures.map((closure, currentIndex) =>
      currentIndex === index ? result.closure : closure
    );
    ctx.logAction('Correction mois clôturé', 'Mois', 0, result.auditDetails);
    ctx.notify();
    return { success: true };
  };

  return {
    genererVersementsMois,
    actualiserVersementsMois,
    validerVersement,
    chargerTravaux,
    controlerAccordTravaux,
    addTravaux,
    updateTravaux,
    cloturerMois,
    corrigerMoisCloture,
  };
}

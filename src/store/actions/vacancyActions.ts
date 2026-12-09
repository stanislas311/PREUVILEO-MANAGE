import type {
  Candidat,
  EncaissementVisite,
  Locataire,
  StatutVisite,
} from '@/types';
import { getStatutLogementDerive } from '@/services/unitLifecycleService';
import { estProprieteAutorisee, verifierDroit } from '@/utils/permissions';
import {
  collecterFraisVisite,
  creerLocataireDepuisCandidat,
  peutTransformerCandidat,
} from '@/services/vacancyService';
import type { StoreContext } from '../storeContext';
import { isApiConfigured } from '@/api/client';
import {
  ajouterCandidatApi,
  chargerCandidatsApi,
  chargerVacantsApi,
  encaisserFraisVisiteApi,
  modifierCandidatApi,
} from '@/api/vacancies';

export function createVacancyActions(ctx: StoreContext) {
  const chargerVacants = async () => {
    if (!isApiConfigured()) return [];
    const [units, candidats] = await Promise.all([
      chargerVacantsApi(),
      chargerCandidatsApi(),
    ]);
    ctx.state.candidats = candidats;
    ctx.state.encaissementsVisites = [];
    ctx.notify();
    return units;
  };

  const ajouterCandidat = async (
    data: Omit<
      Candidat,
      | 'id'
      | 'statutVisite'
      | 'transformeEnLocataire'
      | 'enregistreParId'
      | 'dateEnregistrement'
    >
  ): Promise<{ success: boolean; message?: string; candidat?: Candidat }> => {
    if (!verifierDroit(ctx.state.currentUser, 'VACANTS', 'MODIFICATION')) {
      return { success: false, message: 'Droit de gestion des visites requis.' };
    }
    if (isApiConfigured()) {
      try {
        const candidat = await ajouterCandidatApi(data);
        ctx.state.candidats = [...ctx.state.candidats, candidat];
        ctx.notify();
        return { success: true, candidat };
      } catch (error) {
        return {
          success: false,
          message: error instanceof Error ? error.message : 'La création de la visite a échoué.',
        };
      }
    }
    const logement = ctx.state.logements.find(
      (item) =>
        item.id === data.logementViseId &&
        getStatutLogementDerive(item, ctx.state.baux) === 'VACANT'
    );
    if (!logement) {
      return { success: false, message: 'Choisissez un logement actuellement vacant.' };
    }
    if (!estProprieteAutorisee(ctx.state.currentUser, logement.proprieteId)) {
      return { success: false, message: 'Ce logement est hors de votre périmètre autorisé.' };
    }
    if (!data.nom.trim() || !data.prenom.trim() || !data.telephone.trim()) {
      return { success: false, message: 'Nom, prénom et téléphone sont obligatoires.' };
    }
    const candidat: Candidat = {
      ...data,
      nom: data.nom.trim(),
      prenom: data.prenom.trim(),
      telephone: data.telephone.trim(),
      id: ctx.state.candidats.reduce((max, item) => Math.max(max, item.id), 0) + 1,
      statutVisite: 'PLANIFIEE',
      transformeEnLocataire: false,
      enregistreParId: ctx.state.currentUser?.id ?? 1,
      dateEnregistrement: ctx.state.config.dateReferenceSimulation,
    };
    ctx.state.candidats = [...ctx.state.candidats, candidat];
    ctx.logAction('Visite planifiée', 'Candidat', candidat.id, `${candidat.prenom} ${candidat.nom}, ${logement.designation}`);
    ctx.notify();
    return { success: true, candidat };
  };

  const modifierStatutVisite = async (
    candidatId: number,
    statutVisite: StatutVisite
  ): Promise<{ success: boolean; message?: string; candidat?: Candidat }> => {
    if (!verifierDroit(ctx.state.currentUser, 'VACANTS', 'MODIFICATION')) {
      return { success: false, message: 'Droit de gestion des visites requis.' };
    }
    if (isApiConfigured()) {
      try {
        const candidat = await modifierCandidatApi(candidatId, { statutVisite });
        ctx.state.candidats = ctx.state.candidats.map((item) =>
          item.id === candidatId ? candidat : item
        );
        ctx.notify();
        return { success: true, candidat };
      } catch (error) {
        return {
          success: false,
          message: error instanceof Error ? error.message : 'La modification de la visite a échoué.',
        };
      }
    }
    const candidat = ctx.state.candidats.find((item) => item.id === candidatId);
    if (!candidat) return { success: false, message: 'Visite introuvable.' };
    const logement = ctx.state.logements.find((item) => item.id === candidat.logementViseId);
    if (!logement || !estProprieteAutorisee(ctx.state.currentUser, logement.proprieteId)) {
      return { success: false, message: 'Cette visite est hors de votre périmètre autorisé.' };
    }
    if (candidat.transformeEnLocataire) {
      return { success: false, message: 'Cette visite a déjà été transformée en bail.' };
    }
    const updated = { ...candidat, statutVisite };
    ctx.state.candidats = ctx.state.candidats.map((item) =>
      item.id === candidatId ? updated : item
    );
    ctx.logAction('Statut visite modifié', 'Candidat', candidatId, statutVisite);
    ctx.notify();
    return { success: true, candidat: updated };
  };

  const encaisserFraisVisite = async (
    candidatId: number,
    montant: number,
    mode: 'ESPECES' | 'MOBILE_MONEY'
  ): Promise<{ success: boolean; message?: string; encaissement?: EncaissementVisite }> => {
    if (!verifierDroit(ctx.state.currentUser, 'VACANTS', 'MODIFICATION')) {
      return { success: false, message: 'Droit de gestion des visites requis.' };
    }
    if (isApiConfigured()) {
      try {
        const encaissement = await encaisserFraisVisiteApi(candidatId, {
          montant,
          mode,
          date: new Date().toISOString().slice(0, 10),
        });
        ctx.state.encaissementsVisites = [
          ...ctx.state.encaissementsVisites.filter((item) => item.id !== encaissement.id),
          encaissement,
        ];
        ctx.state.candidats = ctx.state.candidats.map((item) =>
          item.id === candidatId
            ? { ...item, encaissementVisiteId: encaissement.id }
            : item
        );
        ctx.notify();
        return { success: true, encaissement };
      } catch (error) {
        return {
          success: false,
          message: error instanceof Error ? error.message : 'L’encaissement des frais de visite a échoué.',
        };
      }
    }
    const candidat = ctx.state.candidats.find((item) => item.id === candidatId);
    const logement = candidat
      ? ctx.state.logements.find((item) => item.id === candidat.logementViseId)
      : undefined;
    if (!logement || !estProprieteAutorisee(ctx.state.currentUser, logement.proprieteId)) {
      return { success: false, message: 'Cette visite est hors de votre périmètre autorisé.' };
    }
    const result = collecterFraisVisite({
      candidats: ctx.state.candidats,
      encaissements: ctx.state.encaissementsVisites,
      candidatId,
      montant,
      date: ctx.state.config.dateReferenceSimulation,
      mode,
      utilisateurId: ctx.state.currentUser?.id ?? 1,
    });
    if (!result.ok) return { success: false, message: result.error };
    ctx.state.candidats = result.candidats;
    ctx.state.encaissementsVisites = result.encaissements;
    ctx.logAction('Frais de visite encaissés', 'EncaissementVisite', result.encaissement.id, `${montant} FCFA, ${mode}`);
    ctx.notify();
    return { success: true, encaissement: result.encaissement };
  };

  const transformerCandidatEnLocataire = async (
    candidatId: number
  ): Promise<{ success: boolean; message?: string; locataire?: Locataire }> => {
    if (!verifierDroit(ctx.state.currentUser, 'VACANTS', 'MODIFICATION')) {
      return { success: false, message: 'Droit de gestion des visites requis.' };
    }
    if (isApiConfigured()) {
      return {
        success: false,
        message: 'La transformation s’effectue depuis le tiroir d’attribution.',
      };
    }
    const candidat = ctx.state.candidats.find((item) => item.id === candidatId);
    if (!candidat) return { success: false, message: 'Visite introuvable.' };
    if (candidat.statutVisite !== 'ACCEPTEE') {
      return { success: false, message: 'Un accord est requis avant de transformer le candidat.' };
    }
    const logement = ctx.state.logements.find((item) => item.id === candidat.logementViseId);
    if (!logement || !estProprieteAutorisee(ctx.state.currentUser, logement.proprieteId)) {
      return { success: false, message: 'Cette visite est hors de votre périmètre autorisé.' };
    }
    if (!peutTransformerCandidat(candidat)) {
      return { success: false, message: 'Encaissez les frais de visite avant de créer le locataire.' };
    }
    if (candidat.locataireId) {
      const existant = ctx.state.locataires.find((item) => item.id === candidat.locataireId);
      return existant
        ? { success: true, locataire: existant }
        : { success: false, message: 'Le locataire lié à cette visite est introuvable.' };
    }
    const nextNum = ctx.state.locataires.length + 1;
    const result = creerLocataireDepuisCandidat(
      candidat,
      Date.now(),
      `LOC-${nextNum.toString().padStart(4, '0')}`,
      new Date().toISOString().split('T')[0]
    );
    if (!result.ok) return { success: false, message: result.error };
    const locataire = result.locataire;
    ctx.state.locataires = [...ctx.state.locataires, locataire];
    ctx.logAction('Création locataire', 'Locataire', locataire.id, `Ajout locataire ${locataire.prenom} ${locataire.nom} (${locataire.code})`);
    ctx.state.candidats = ctx.state.candidats.map((item) =>
      item.id === candidatId ? result.candidat : item
    );
    ctx.logAction('Candidat transformé en locataire', 'Candidat', candidatId, `${locataire.prenom} ${locataire.nom}`);
    ctx.notify();
    return { success: true, locataire };
  };

  return {
    chargerVacants,
    ajouterCandidat,
    modifierStatutVisite,
    encaisserFraisVisite,
    transformerCandidatEnLocataire,
  };
}

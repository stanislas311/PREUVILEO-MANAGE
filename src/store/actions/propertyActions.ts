import {
  creerProprieteAvecLogements as creerProprieteAvecLogementsService,
  modifierProprieteAvecLogements as modifierProprieteAvecLogementsService,
  type ModificationProprieteInput,
  type NouvelleProprieteInput,
} from '@/services/propertyService';
import type { StoreContext } from '../storeContext';
import { isApiConfigured } from '@/api/client';
import { chargerProprietesEtLogementsApi, creerProprieteApi } from '@/api/properties';

export function createPropertyActions(ctx: StoreContext) {
  const chargerProprietesEtLogements = async () => {
    if (!isApiConfigured()) return;
    const data = await chargerProprietesEtLogementsApi();
    ctx.state.proprietes = data.proprietes;
    ctx.state.logements = data.logements;
    ctx.notify();
  };

  const creerProprieteAvecLogements = async (donnees: NouvelleProprieteInput) => {
    if (isApiConfigured()) {
      if (
        donnees.photos?.length
        || donnees.etatGeneral
        || donnees.notes
        || donnees.logements.some((unit) =>
          unit.compteurEau
          || unit.compteurElectricite
          || unit.etat
          || unit.tauxCommissionSpecifique !== undefined
          || unit.aConfigurer
        )
      ) {
        return {
          success: false as const,
          message: 'Photos, état général, notes et certains détails de logement ne sont pas encore pris en charge par l’API.',
        };
      }
      const created = await creerProprieteApi(donnees);
      ctx.state.proprietes = [...ctx.state.proprietes, created.propriete];
      ctx.state.logements = [...ctx.state.logements, ...created.logements];
      ctx.notify();
      return {
        success: true as const,
        propriete: created.propriete,
        logements: created.logements,
      };
    }
    const result = await creerProprieteAvecLogementsService({
      donnees,
      proprietaires: ctx.state.proprietaires,
      proprietes: ctx.state.proprietes,
      logements: ctx.state.logements,
      utilisateurId: ctx.state.currentUser?.id ?? 1,
      utilisateurNom: ctx.state.currentUser
        ? `${ctx.state.currentUser.prenom} ${ctx.state.currentUser.nom}`
        : 'Système',
      dateHeure: new Date().toISOString(),
    });
    if (!result.ok) {
      return { success: false as const, message: result.error };
    }
    ctx.state.proprietes = [...ctx.state.proprietes, result.propriete];
    ctx.state.logements = [...ctx.state.logements, ...result.logements];
    ctx.state.journal = [result.journal, ...ctx.state.journal];
    ctx.notify();
    return {
      success: true as const,
      propriete: result.propriete,
      logements: result.logements,
    };
  };

  const modifierProprieteAvecLogements = async (
    proprieteId: number,
    donnees: ModificationProprieteInput
  ) => {
    if (isApiConfigured()) {
      return {
        success: false as const,
        message: 'La modification de propriété et de logements n’est pas encore disponible dans l’API.',
      };
    }
    const result = await modifierProprieteAvecLogementsService({
      proprieteId,
      donnees,
      proprietaires: ctx.state.proprietaires,
      proprietes: ctx.state.proprietes,
      logements: ctx.state.logements,
      baux: ctx.state.baux,
      utilisateurId: ctx.state.currentUser?.id ?? 1,
      utilisateurNom: ctx.state.currentUser
        ? `${ctx.state.currentUser.prenom} ${ctx.state.currentUser.nom}`
        : 'Système',
      dateHeure: new Date().toISOString(),
    });
    if (!result.ok) {
      return { success: false as const, message: result.error };
    }
    ctx.state.proprietes = ctx.state.proprietes.map((propriete) =>
      propriete.id === proprieteId ? result.propriete : propriete
    );
    ctx.state.logements = [
      ...ctx.state.logements.filter((logement) => logement.proprieteId !== proprieteId),
      ...result.logements,
    ];
    ctx.state.journal = [result.journal, ...ctx.state.journal];
    ctx.notify();
    return {
      success: true as const,
      propriete: result.propriete,
      logements: result.logements,
    };
  };

  return {
    chargerProprietesEtLogements,
    creerProprieteAvecLogements,
    modifierProprieteAvecLogements,
  };
}

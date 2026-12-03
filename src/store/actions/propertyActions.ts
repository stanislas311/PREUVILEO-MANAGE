import {
  creerProprieteAvecLogements as creerProprieteAvecLogementsService,
  modifierProprieteAvecLogements as modifierProprieteAvecLogementsService,
  type ModificationProprieteInput,
  type NouvelleProprieteInput,
} from '@/services/propertyService';
import type { StoreContext } from '../storeContext';

export function createPropertyActions(ctx: StoreContext) {
  const creerProprieteAvecLogements = async (donnees: NouvelleProprieteInput) => {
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
    creerProprieteAvecLogements,
    modifierProprieteAvecLogements,
  };
}

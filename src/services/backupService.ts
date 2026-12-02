import type { AppState } from '@/store/useAppStore';
import type { PhotoPropriete, Utilisateur } from '@/types';
import { synchroniserStatutLogements } from '@/services/unitLifecycleService';

const STATE_ARRAY_FIELDS = [
  'proprietaires', 'mandats', 'proprietes', 'logements', 'locataires', 'baux',
  'echeances', 'paiements', 'quittances', 'affectations', 'avances', 'cautions',
  'fraisEntrees', 'versements', 'travaux', 'moisClotures', 'utilisateurs',
  'roles', 'journal', 'dossiersImpayes', 'etapesImpayes', 'importBatches',
  'candidats', 'encaissementsVisites',
] as const;

function isAppState(value: unknown): value is AppState {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as Record<string, unknown>;
  return (
    Boolean(candidate.config && typeof candidate.config === 'object') &&
    STATE_ARRAY_FIELDS.every((field) => Array.isArray(candidate[field])) &&
    (candidate.currentUser === null || typeof candidate.currentUser === 'object') &&
    typeof candidate.activeScreen === 'string'
  );
}

function estPhotoPropriete(value: unknown): value is PhotoPropriete {
  if (!value || typeof value !== 'object') return false;
  const photo = value as Record<string, unknown>;
  return (
    typeof photo.id === 'string' &&
    typeof photo.proprieteId === 'number' &&
    typeof photo.dataUrl === 'string'
  );
}

export function construireDocumentSauvegarde(
  state: AppState,
  photos: PhotoPropriete[],
  createdAt = new Date().toISOString()
): string {
  return JSON.stringify(
    {
      format: 'PREUVILEO_BACKUP_V1',
      createdAt,
      state,
      photos,
    },
    null,
    2
  );
}

export function restaurerEtatSauvegarde(
  contents: string,
  session: { currentUser: Utilisateur | null; activeScreen: string },
  dateRestauration: string
): { ok: true; state: AppState; photos: PhotoPropriete[] } | { ok: false; error: string } {
  let payload: unknown;
  try {
    payload = JSON.parse(contents);
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error
        ? `Fichier JSON invalide : ${error.message}`
        : 'Fichier JSON invalide.',
    };
  }
  if (!payload || typeof payload !== 'object') {
    return { ok: false, error: 'Format de sauvegarde inconnu.' };
  }
  const document = payload as Record<string, unknown>;
  const state = document.state;
  if (
    document.format !== 'PREUVILEO_BACKUP_V1' ||
    !isAppState(state) ||
    typeof state.config.dateReferenceSimulation !== 'string'
  ) {
    return { ok: false, error: 'Cette sauvegarde est invalide ou incompatible.' };
  }

  const photos = Array.isArray(document.photos)
    ? document.photos.filter(estPhotoPropriete)
    : [];

  const restored: AppState = {
    ...state,
    logements: synchroniserStatutLogements(state.logements, state.baux),
    currentUser: session.currentUser,
    isLocked: false,
    activeScreen: session.activeScreen,
    journal: [
      {
        id: Date.parse(dateRestauration),
        utilisateurId: session.currentUser?.id ?? 1,
        utilisateurNom: session.currentUser
          ? `${session.currentUser.prenom} ${session.currentUser.nom}`
          : 'Système',
        dateHeure: dateRestauration,
        action: 'Restauration sauvegarde',
        entite: 'Sauvegarde',
        entiteId: 0,
        details: 'Restauration confirmée de l’état complet de l’application.',
      },
      ...state.journal,
    ],
  };
  return { ok: true, state: restored, photos };
}

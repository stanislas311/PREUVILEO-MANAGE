import type {
  Bail,
  JournalOperation,
  Logement,
  PhotoPropriete,
  Proprietaire,
  Propriete,
} from '@/types';
import { getStatutLogementDerive } from '@/services/unitLifecycleService';
import type {
  NouvellePhotoPropriete,
  PhotoProprieteEntrante,
} from '@/services/photoStorage';
import {
  ajouterPhotoPropriete,
  listerPhotosPropriete,
  supprimerPhotosPropriete,
  synchroniserPhotosPropriete,
} from '@/services/photoStorage';

export interface NouveauLogementInput {
  reference: string;
  type: string;
  loyerMensuel: number;
  designation?: string;
  compteurElectricite?: string;
  compteurEau?: string;
  etat?: string;
  tauxCommissionSpecifique?: number;
  aConfigurer?: boolean;
}

export interface NouvelleProprieteInput {
  nom: string;
  adresse: string;
  localite: string;
  proprietaireId: number;
  code?: string;
  description?: string;
  etatGeneral?: string;
  notes?: string;
  logements: NouveauLogementInput[];
  photos?: NouvellePhotoPropriete[];
}

export interface CreerProprieteAvecLogementsParams {
  donnees: NouvelleProprieteInput;
  proprietaires: Proprietaire[];
  proprietes: Propriete[];
  logements: Logement[];
  utilisateurId: number;
  utilisateurNom: string;
  dateHeure?: string;
}

export type ResultatCreationPropriete =
  | {
      ok: true;
      propriete: Propriete;
      logements: Logement[];
      journal: JournalOperation;
    }
  | { ok: false; error: string };

function codeProprieteSuivant(proprietes: Propriete[]): string {
  let maximum = 0;
  for (const propriete of proprietes) {
    const correspondance = /^BIEN-(\d+)$/.exec(propriete.code.trim().toUpperCase());
    if (correspondance) {
      maximum = Math.max(maximum, Number(correspondance[1]));
    }
  }
  return `BIEN-${String(maximum + 1).padStart(4, '0')}`;
}

export async function creerProprieteAvecLogements(
  params: CreerProprieteAvecLogementsParams
): Promise<ResultatCreationPropriete> {
  const { donnees } = params;

  const nom = donnees.nom?.trim();
  if (!nom) {
    return { ok: false, error: 'Le nom de la propriété est obligatoire.' };
  }

  const proprietaire = params.proprietaires.find(
    (item) => item.id === donnees.proprietaireId
  );
  if (!proprietaire || proprietaire.archive) {
    return { ok: false, error: 'Le propriétaire sélectionné est introuvable.' };
  }

  const references = new Set<string>();
  for (const logement of donnees.logements) {
    const reference = logement.reference?.trim().toUpperCase();
    if (!reference) {
      return { ok: false, error: 'Chaque logement doit avoir une référence non vide.' };
    }
    if (references.has(reference)) {
      return {
        ok: false,
        error: `La référence de logement « ${reference} » est dupliquée dans la propriété.`,
      };
    }
    references.add(reference);

    if (!logement.type?.trim()) {
      return { ok: false, error: 'Le type de chaque logement est obligatoire.' };
    }
    if (!Number.isSafeInteger(logement.loyerMensuel) || logement.loyerMensuel < 0) {
      return {
        ok: false,
        error: 'Le loyer de chaque logement doit être un entier FCFA positif ou nul.',
      };
    }
    if (logement.tauxCommissionSpecifique !== undefined) {
      const taux = logement.tauxCommissionSpecifique;
      if (!Number.isFinite(taux) || taux < 0 || taux > 100) {
        return {
          ok: false,
          error: 'Le taux spécifique doit être compris entre 0 et 100.',
        };
      }
    }
  }

  const code = donnees.code?.trim().toUpperCase() || codeProprieteSuivant(params.proprietes);
  if (params.proprietes.some((item) => item.code.trim().toUpperCase() === code)) {
    return { ok: false, error: `Le code de propriété « ${code} » est déjà utilisé.` };
  }

  const proprieteId =
    params.proprietes.reduce((maximum, item) => Math.max(maximum, item.id), 0) + 1;
  const premierLogementId =
    params.logements.reduce((maximum, item) => Math.max(maximum, item.id), 0) + 1;

  const logements: Logement[] = donnees.logements.map((logement, index) => {
    const reference = logement.reference.trim();
    return {
      id: premierLogementId + index,
      code: reference,
      proprieteId,
      designation: logement.designation?.trim() || reference,
      type: logement.type.trim(),
      loyerMensuel: logement.loyerMensuel,
      statut: 'VACANT',
      compteurEau: logement.compteurEau?.trim() || undefined,
      compteurElectricite: logement.compteurElectricite?.trim() || undefined,
      etat: logement.etat?.trim() || undefined,
      tauxCommissionSpecifique: logement.tauxCommissionSpecifique,
      aConfigurer: logement.aConfigurer || undefined,
    };
  });

  const propriete: Propriete = {
    id: proprieteId,
    code,
    proprietaireId: proprietaire.id,
    nom,
    adresse: donnees.adresse?.trim() || '',
    localite: donnees.localite?.trim() || '',
    description: donnees.description?.trim() || undefined,
    etatGeneral: donnees.etatGeneral?.trim() || undefined,
    notes: donnees.notes?.trim() || undefined,
    nombreLogements: logements.length,
    archive: false,
  };

  const photos = donnees.photos ?? [];
  if (photos.length > 0) {
    try {
      const ajoutees: PhotoPropriete[] = [];
      for (const photo of photos) {
        ajoutees.push(await ajouterPhotoPropriete(proprieteId, photo));
      }
      const couverture = ajoutees.find((photo) => photo.estCouverture) ?? ajoutees[0];
      propriete.photoCouvertureId = couverture?.id;
      propriete.nombrePhotos = ajoutees.length;
      propriete.photoUrl = couverture?.dataUrl;
    } catch (error) {
      await supprimerPhotosPropriete(proprieteId).catch(() => undefined);
      return {
        ok: false,
        error:
          error instanceof Error
            ? error.message
            : 'Enregistrement des photos impossible.',
      };
    }
  }

  const journal: JournalOperation = {
    id: Date.now(),
    utilisateurId: params.utilisateurId,
    utilisateurNom: params.utilisateurNom,
    dateHeure: params.dateHeure ?? new Date().toISOString(),
    action: 'Création propriété',
    entite: 'Propriete',
    entiteId: proprieteId,
    details: `Création ${nom} (${code}) avec ${logements.length} logement(s)${
      photos.length > 0 ? ` et ${photos.length} photo(s)` : ''
    }.`,
  };

  return { ok: true, propriete, logements, journal };
}

export interface LogementModifieInput extends NouveauLogementInput {
  id?: number;
}

export interface ModificationProprieteInput {
  nom: string;
  adresse: string;
  localite: string;
  proprietaireId: number;
  code?: string;
  description?: string;
  etatGeneral?: string;
  notes?: string;
  logements: LogementModifieInput[];
  photos?: PhotoProprieteEntrante[];
}

export interface ModifierProprieteAvecLogementsParams {
  proprieteId: number;
  donnees: ModificationProprieteInput;
  proprietaires: Proprietaire[];
  proprietes: Propriete[];
  logements: Logement[];
  baux?: Bail[];
  utilisateurId: number;
  utilisateurNom: string;
  dateHeure?: string;
}

export type ResultatModificationPropriete =
  | {
      ok: true;
      propriete: Propriete;
      logements: Logement[];
      photos: PhotoPropriete[];
      journal: JournalOperation;
    }
  | { ok: false; error: string };

function validerLogementsModifies(
  logements: LogementModifieInput[],
  logementsExistants: Logement[],
  baux?: Bail[]
): string | null {
  if (logements.length === 0) {
    return 'La propriété doit comporter au moins un logement.';
  }

  const references = new Set<string>();
  const idsExistants = new Set(logementsExistants.map((logement) => logement.id));
  const idsConserves = new Set<number>();

  for (const logement of logements) {
    const reference = logement.reference?.trim().toUpperCase();
    if (!reference) {
      return 'Chaque logement doit avoir une référence non vide.';
    }
    if (references.has(reference)) {
      return `La référence de logement « ${reference} » est dupliquée dans la propriété.`;
    }
    references.add(reference);

    if (!logement.type?.trim()) {
      return 'Le type de chaque logement est obligatoire.';
    }
    if (!Number.isSafeInteger(logement.loyerMensuel) || logement.loyerMensuel < 0) {
      return 'Le loyer de chaque logement doit être un entier FCFA positif ou nul.';
    }
    if (logement.tauxCommissionSpecifique !== undefined) {
      const taux = logement.tauxCommissionSpecifique;
      if (!Number.isFinite(taux) || taux < 0 || taux > 100) {
        return 'Le taux spécifique doit être compris entre 0 et 100.';
      }
    }

    if (logement.id !== undefined) {
      if (!idsExistants.has(logement.id)) {
        return 'Un logement à modifier est introuvable dans cette propriété.';
      }
      if (idsConserves.has(logement.id)) {
        return 'Un même logement ne peut être présent qu’une seule fois.';
      }
      idsConserves.add(logement.id);
    }
  }

  for (const existant of logementsExistants) {
    const statut = baux
      ? getStatutLogementDerive(existant, baux)
      : existant.statut;
    if (statut === 'OCCUPE' && !idsConserves.has(existant.id)) {
      return `Impossible de supprimer le logement occupé « ${existant.designation} ».`;
    }
  }

  return null;
}

export async function modifierProprieteAvecLogements(
  params: ModifierProprieteAvecLogementsParams
): Promise<ResultatModificationPropriete> {
  const { donnees } = params;
  const existante = params.proprietes.find((item) => item.id === params.proprieteId);
  if (!existante) {
    return { ok: false, error: 'Propriété introuvable.' };
  }

  const nom = donnees.nom?.trim();
  if (!nom) {
    return { ok: false, error: 'Le nom de la propriété est obligatoire.' };
  }

  const proprietaire = params.proprietaires.find(
    (item) => item.id === donnees.proprietaireId
  );
  if (!proprietaire || proprietaire.archive) {
    return { ok: false, error: 'Le propriétaire sélectionné est introuvable.' };
  }

  const logementsExistants = params.logements.filter(
    (logement) => logement.proprieteId === params.proprieteId
  );
  const erreurLogements = validerLogementsModifies(
    donnees.logements,
    logementsExistants,
    params.baux
  );
  if (erreurLogements) {
    return { ok: false, error: erreurLogements };
  }

  const code = donnees.code?.trim().toUpperCase() || existante.code;
  if (
    params.proprietes.some(
      (item) =>
        item.id !== params.proprieteId && item.code.trim().toUpperCase() === code
    )
  ) {
    return { ok: false, error: `Le code de propriété « ${code} » est déjà utilisé.` };
  }

  const existantsParId = new Map(logementsExistants.map((logement) => [logement.id, logement]));
  let prochainId = params.logements.reduce((maximum, item) => Math.max(maximum, item.id), 0) + 1;

  const logements: Logement[] = donnees.logements.map((logement) => {
    const reference = logement.reference.trim();
    const designation = logement.designation?.trim() || reference;
    const existant =
      logement.id !== undefined ? existantsParId.get(logement.id) : undefined;

    if (existant) {
      return {
        ...existant,
        code: reference,
        designation,
        type: logement.type.trim(),
        loyerMensuel: logement.loyerMensuel,
        compteurEau: logement.compteurEau?.trim() || undefined,
        compteurElectricite: logement.compteurElectricite?.trim() || undefined,
        etat: logement.etat?.trim() || existant.etat,
        tauxCommissionSpecifique: logement.tauxCommissionSpecifique,
        aConfigurer: logement.aConfigurer || undefined,
      };
    }

    return {
      id: prochainId++,
      code: reference,
      proprieteId: params.proprieteId,
      designation,
      type: logement.type.trim(),
      loyerMensuel: logement.loyerMensuel,
      statut: 'VACANT',
      compteurEau: logement.compteurEau?.trim() || undefined,
      compteurElectricite: logement.compteurElectricite?.trim() || undefined,
      etat: logement.etat?.trim() || undefined,
      tauxCommissionSpecifique: logement.tauxCommissionSpecifique,
      aConfigurer: logement.aConfigurer || undefined,
    };
  });

  let photos: PhotoPropriete[] = [];
  let photoUrl = existante.photoUrl;
  let photoCouvertureId = existante.photoCouvertureId;
  let nombrePhotos = existante.nombrePhotos;

  if (donnees.photos) {
    const photosAvant = await listerPhotosPropriete(params.proprieteId);
    try {
      photos = await synchroniserPhotosPropriete(params.proprieteId, donnees.photos);
    } catch (error) {
      if (photosAvant.length > 0) {
        await synchroniserPhotosPropriete(
          params.proprieteId,
          photosAvant.map((photo) => ({
            id: photo.id,
            dataUrl: photo.dataUrl,
            nomFichier: photo.nomFichier,
            taille: photo.taille,
            estCouverture: photo.estCouverture,
            ordre: photo.ordre,
          }))
        ).catch(() => undefined);
      } else {
        await supprimerPhotosPropriete(params.proprieteId).catch(() => undefined);
      }
      return {
        ok: false,
        error:
          error instanceof Error
            ? error.message
            : 'Enregistrement des photos impossible.',
      };
    }

    const couverture = photos.find((photo) => photo.estCouverture) ?? photos[0];
    photoUrl = couverture?.dataUrl;
    photoCouvertureId = couverture?.id;
    nombrePhotos = photos.length;
  }

  const propriete: Propriete = {
    ...existante,
    code,
    proprietaireId: proprietaire.id,
    nom,
    adresse: donnees.adresse?.trim() || '',
    localite: donnees.localite?.trim() || existante.localite,
    description: donnees.description?.trim() || undefined,
    etatGeneral: donnees.etatGeneral?.trim() || existante.etatGeneral,
    notes: donnees.notes?.trim() || undefined,
    nombreLogements: logements.length,
    photoUrl,
    photoCouvertureId,
    nombrePhotos,
  };

  const journal: JournalOperation = {
    id: Date.now(),
    utilisateurId: params.utilisateurId,
    utilisateurNom: params.utilisateurNom,
    dateHeure: params.dateHeure ?? new Date().toISOString(),
    action: 'Modification propriété',
    entite: 'Propriete',
    entiteId: params.proprieteId,
    details: `Modification ${nom} (${code}) avec ${logements.length} logement(s)${
      donnees.photos ? ` et ${donnees.photos.length} photo(s)` : ''
    }.`,
  };

  return { ok: true, propriete, logements, photos, journal };
}

import type {
  JournalOperation,
  Logement,
  PhotoPropriete,
  Proprietaire,
  Propriete,
} from '@/types';
import type { NouvellePhotoPropriete } from '@/services/photoStorage';
import { ajouterPhotoPropriete, supprimerPhotosPropriete } from '@/services/photoStorage';

export interface NouveauLogementInput {
  reference: string;
  type: string;
  loyerMensuel: number;
  designation?: string;
  compteurElectricite?: string;
  compteurEau?: string;
  etat?: string;
  tauxCommissionSpecifique?: number;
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

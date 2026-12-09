import type {
  AffectationPaiement,
  AvanceLoyer,
  Bail,
  Caution,
  Echeance,
  FraisEntree,
  JournalOperation,
  Locataire,
  Logement,
  Paiement,
  Quittance,
  Travaux,
} from '@/types';
import type {
  AttribuerLogementInput,
  ImpayesSortieSummary,
  LibererLogementInput,
} from '@/services/unitLifecycleModel';
import { apiRequest } from './client';

export interface AttributionApiResult {
  bail: Bail;
  logement: Logement;
  locataire: Locataire;
  echeances: Echeance[];
  caution: Caution;
  paiements: Paiement[];
  quittances: Quittance[];
  affectations: AffectationPaiement[];
  avances: AvanceLoyer[];
  fraisEntree?: FraisEntree;
  journal: JournalOperation[];
}

export interface LiberationApiResult {
  bail: Bail;
  logement: Logement;
  caution?: Caution;
  montantRestitue: number;
  travauxDeduits: number;
  travauxRemiseEnEtat?: Travaux;
  impayesSortie: ImpayesSortieSummary;
  alerteImpayes?: string;
  journal: JournalOperation;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function integer(value: unknown, field: string): number {
  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed)) {
    throw new Error(`Valeur entière invalide : ${field}.`);
  }
  return parsed;
}

function text(value: unknown, field: string): string {
  if (typeof value !== 'string') throw new Error(`Texte invalide : ${field}.`);
  return value;
}

function optionalText(value: unknown): string | undefined {
  return typeof value === 'string' && value.length > 0 ? value : undefined;
}

function date(value: unknown, field: string): string {
  return text(value, field).slice(0, 10);
}

function optionalDate(value: unknown): string | undefined {
  return typeof value === 'string' ? value.slice(0, 10) : undefined;
}

function array(value: unknown, field: string): unknown[] {
  if (!Array.isArray(value)) throw new Error(`Liste invalide : ${field}.`);
  return value;
}

function decodeBail(value: unknown): Bail {
  if (!isRecord(value)) throw new Error('Bail invalide.');
  return {
    id: integer(value.id, 'bail'),
    locataireId: integer(value.locataireId, 'locataire du bail'),
    logementId: integer(value.logementId, 'logement du bail'),
    dateEntree: date(value.dateEntree, 'entrée du bail'),
    dateSortie: optionalDate(value.dateSortie),
    loyerConvenu: integer(value.loyerConvenu, 'loyer convenu'),
    moisCaution: integer(value.moisCaution, 'mois de caution'),
    montantCaution: integer(value.montantCaution, 'caution'),
    moisAvance: integer(value.moisAvance, 'mois d’avance'),
    montantAvance: integer(value.montantAvance, 'avance'),
    fraisEntree: integer(value.fraisEntree, 'frais d’entrée'),
    statut: value.statut === 'TERMINE' ? 'TERMINE' : 'ACTIF',
    dateCreation: date(value.dateCreation, 'création du bail'),
  };
}

function decodeLogement(value: unknown): Logement {
  if (!isRecord(value)) throw new Error('Logement invalide.');
  return {
    id: integer(value.id, 'logement'),
    code: text(value.code, 'code logement'),
    proprieteId: integer(value.proprieteId, 'propriété du logement'),
    designation: text(value.designation, 'désignation du logement'),
    type: text(value.type, 'type de logement'),
    description: optionalText(value.description),
    loyerMensuel: integer(value.loyerMensuel, 'loyer mensuel'),
    statut: value.statut === 'OCCUPE' ? 'OCCUPE' : value.statut === 'EN_TRAVAUX' ? 'EN_TRAVAUX' : 'VACANT',
    compteurEau: optionalText(value.compteurEau),
    compteurElectricite: optionalText(value.compteurElectricite),
    dateLiberation: optionalDate(value.dateLiberation),
    etat: optionalText(value.etat),
    tauxCommissionSpecifique: value.tauxCommissionSpecifique == null
      ? undefined
      : integer(value.tauxCommissionSpecifique, 'taux de commission'),
    aConfigurer: value.aConfigurer === true,
  };
}

function decodeLocataire(value: unknown): Locataire {
  if (!isRecord(value)) throw new Error('Locataire invalide.');
  return {
    id: integer(value.id, 'locataire'),
    code: text(value.code, 'code locataire'),
    nom: text(value.nom, 'nom du locataire'),
    prenom: text(value.prenom, 'prénom du locataire'),
    telephone: text(value.telephone, 'téléphone du locataire'),
    telephoneSecondaire: optionalText(value.telephoneSecondaire),
    typeIdentite: text(value.typeIdentite, 'type de pièce'),
    numeroIdentite: text(value.numeroIdentite, 'numéro de pièce'),
    dateExpirationPiece: optionalDate(value.dateExpirationPiece),
    dateDelivrancePiece: optionalDate(value.dateDelivrancePiece),
    profession: optionalText(value.profession),
    dateCreation: date(value.dateCreation, 'création du locataire'),
  };
}

function decodeEcheance(value: unknown): Echeance {
  if (!isRecord(value)) throw new Error('Échéance invalide.');
  return {
    id: integer(value.id, 'échéance'),
    bailId: integer(value.bailId, 'bail de l’échéance'),
    mois: integer(value.mois, 'mois de l’échéance'),
    annee: integer(value.annee, 'année de l’échéance'),
    montant: integer(value.montant, 'montant de l’échéance'),
    dateLimite: date(value.dateLimite, 'date limite de l’échéance'),
    montantPaye: integer(value.montantPaye, 'montant payé'),
    resteDu: integer(value.resteDu, 'reste dû'),
    statut: value.statut === 'SOLDEE'
      ? 'SOLDEE'
      : value.statut === 'PARTIELLE'
        ? 'PARTIELLE'
        : value.statut === 'IMPAYEE'
          ? 'IMPAYEE'
          : 'A_ECHOIR',
    penalite: value.penalite == null ? undefined : integer(value.penalite, 'pénalité'),
  };
}

function decodeCaution(value: unknown): Caution {
  if (!isRecord(value)) throw new Error('Caution invalide.');
  return {
    id: integer(value.id, 'caution'),
    bailId: integer(value.bailId, 'bail de la caution'),
    montantVerse: integer(value.montantVerse, 'caution versée'),
    montantRestitue: value.montantRestitue == null
      ? undefined
      : integer(value.montantRestitue, 'caution restituée'),
    dateVersement: date(value.dateVersement, 'versement de la caution'),
    dateRestitution: optionalDate(value.dateRestitution),
    montantTravauxDeduits: value.montantTravauxDeduits == null
      ? undefined
      : integer(value.montantTravauxDeduits, 'travaux déduits'),
    statut: value.statut === 'RESTITUEE'
      ? 'RESTITUEE'
      : value.statut === 'RESTITUEE_PARTIELLEMENT'
        ? 'RESTITUEE_PARTIELLEMENT'
        : 'ACTIVE',
  };
}

function decodePaiement(value: unknown): Paiement {
  if (!isRecord(value)) throw new Error('Paiement invalide.');
  return {
    id: integer(value.id, 'paiement'),
    bailId: integer(value.bailId, 'bail du paiement'),
    locataireId: integer(value.locataireId, 'locataire du paiement'),
    montant: integer(value.montant, 'montant du paiement'),
    datePaiement: date(value.datePaiement, 'date du paiement'),
    mode: value.mode === 'MOBILE_MONEY' ? 'MOBILE_MONEY' : 'ESPECES',
    referenceMM: optionalText(value.referenceMM),
    annule: value.annule === true,
    confirmeDoublon: value.confirmeDoublon === true,
    utilisateurSaisieId: integer(value.utilisateurSaisieId, 'auteur du paiement'),
    dateSaisie: text(value.dateSaisie, 'date de saisie'),
  };
}

function decodeQuittance(value: unknown): Quittance {
  if (!isRecord(value)) throw new Error('Quittance invalide.');
  return {
    id: integer(value.id, 'quittance'),
    numero: integer(value.numero, 'numéro de quittance'),
    paiementId: integer(value.paiementId, 'paiement de la quittance'),
    dateEmission: date(value.dateEmission, 'émission de la quittance'),
    locataireId: integer(value.locataireId, 'locataire de la quittance'),
    logementId: integer(value.logementId, 'logement de la quittance'),
    proprietaireId: integer(value.proprietaireId, 'propriétaire de la quittance'),
    periodeCouverte: text(value.periodeCouverte, 'période couverte'),
    montant: integer(value.montant, 'montant de la quittance'),
    montantEnLettres: text(value.montantEnLettres, 'montant en lettres'),
    motif: optionalText(value.motif),
    avance: value.avance == null ? undefined : integer(value.avance, 'avance de la quittance'),
    reste: value.reste == null ? undefined : integer(value.reste, 'reste de la quittance'),
    modePaiement: value.modePaiement === 'MOBILE_MONEY' ? 'MOBILE_MONEY' : 'ESPECES',
    referenceMM: optionalText(value.referenceMM),
    soldeRestantDu: integer(value.soldeRestantDu, 'solde restant'),
    annulee: value.annulee === true,
    estDuplicata: value.estDuplicata === true,
  };
}

function decodeAffectation(value: unknown): AffectationPaiement {
  if (!isRecord(value)) throw new Error('Affectation invalide.');
  return {
    id: integer(value.id, 'affectation'),
    paiementId: integer(value.paiementId, 'paiement de l’affectation'),
    echeanceId: integer(value.echeanceId, 'échéance de l’affectation'),
    montant: integer(value.montant, 'montant de l’affectation'),
  };
}

function decodeAvance(value: unknown): AvanceLoyer {
  if (!isRecord(value)) throw new Error('Avance invalide.');
  return {
    id: integer(value.id, 'avance'),
    bailId: integer(value.bailId, 'bail de l’avance'),
    locataireId: integer(value.locataireId, 'locataire de l’avance'),
    paiementId: integer(value.paiementId, 'paiement de l’avance'),
    montant: integer(value.montant, 'montant de l’avance'),
    date: date(value.date, 'date de l’avance'),
  };
}

function decodeFraisEntree(value: unknown): FraisEntree {
  if (!isRecord(value)) throw new Error('Frais d’entrée invalides.');
  return {
    id: integer(value.id, 'frais d’entrée'),
    bailId: integer(value.bailId, 'bail des frais d’entrée'),
    montantTotal: integer(value.montantTotal, 'montant des frais d’entrée'),
    nombreParties: value.nombreParties === 3 ? 3 : 2,
    partDemarcheur: integer(value.partDemarcheur, 'part du démarcheur'),
    partProprietaire: integer(value.partProprietaire, 'part du propriétaire'),
    partEntreprise: value.partEntreprise == null
      ? undefined
      : integer(value.partEntreprise, 'part de l’entreprise'),
    dateReglement: date(value.dateReglement, 'règlement des frais d’entrée'),
  };
}

function decodeTravaux(value: unknown): Travaux {
  if (!isRecord(value)) throw new Error('Travaux invalides.');
  return {
    id: integer(value.id, 'travaux'),
    logementId: integer(value.logementId, 'logement des travaux'),
    proprieteId: integer(value.proprieteId, 'propriété des travaux'),
    nature: optionalText(value.nature),
    description: text(value.description, 'description des travaux'),
    montant: integer(value.montant, 'montant des travaux'),
    date: date(value.date, 'date des travaux'),
    statut: value.statut === 'TERMINE' ? 'TERMINE' : 'EN_COURS',
    estRemiseEnEtat: value.estRemiseEnEtat === true,
    bailId: value.bailId == null ? undefined : integer(value.bailId, 'bail des travaux'),
    accordProprietaire: value.accordProprietaire === true,
    justificatifs: Array.isArray(value.justificatifs)
      ? value.justificatifs.filter((item): item is string => typeof item === 'string')
      : [],
  };
}

function decodeJournal(value: unknown): JournalOperation {
  if (!isRecord(value)) throw new Error('Entrée de journal invalide.');
  return {
    id: integer(value.id, 'journal'),
    utilisateurId: integer(value.utilisateurId, 'auteur du journal'),
    utilisateurNom: text(value.utilisateurNom, 'nom de l’auteur'),
    dateHeure: text(value.dateHeure, 'date du journal'),
    action: text(value.action, 'action du journal'),
    entite: text(value.entite, 'entité du journal'),
    entiteId: integer(value.entiteId, 'élément du journal'),
    details: text(value.details, 'détails du journal'),
  };
}

function decodeImpayesSortie(value: unknown): ImpayesSortieSummary {
  if (!isRecord(value)) throw new Error('Impayés de sortie invalides.');
  return {
    existe: value.existe === true,
    nombreEcheances: integer(value.nombreEcheances, 'nombre d’échéances impayées'),
    montantTotal: integer(value.montantTotal, 'montant des impayés'),
    echeanceIds: array(value.echeanceIds, 'échéances impayées')
      .map((item) => integer(item, 'échéance impayée')),
  };
}

function decodeAttribution(payload: unknown): AttributionApiResult {
  if (!isRecord(payload)) throw new Error('Réponse d’attribution invalide.');
  return {
    bail: decodeBail(payload.bail),
    logement: decodeLogement(payload.logement),
    locataire: decodeLocataire(payload.locataire),
    echeances: array(payload.echeances, 'échéances').map(decodeEcheance),
    caution: decodeCaution(payload.caution),
    paiements: array(payload.paiements, 'paiements').map(decodePaiement),
    quittances: array(payload.quittances, 'quittances').map(decodeQuittance),
    affectations: array(payload.affectations, 'affectations').map(decodeAffectation),
    avances: array(payload.avances, 'avances').map(decodeAvance),
    fraisEntree: payload.fraisEntree == null ? undefined : decodeFraisEntree(payload.fraisEntree),
    journal: array(payload.journal, 'journal').map(decodeJournal),
  };
}

function decodeLiberation(payload: unknown): LiberationApiResult {
  if (!isRecord(payload)) throw new Error('Réponse de libération invalide.');
  return {
    bail: decodeBail(payload.bail),
    logement: decodeLogement(payload.logement),
    caution: payload.caution == null ? undefined : decodeCaution(payload.caution),
    montantRestitue: integer(payload.montantRestitue, 'montant restitué'),
    travauxDeduits: integer(payload.travauxDeduits, 'travaux déduits'),
    travauxRemiseEnEtat: payload.travauxRemiseEnEtat == null
      ? undefined
      : decodeTravaux(payload.travauxRemiseEnEtat),
    impayesSortie: decodeImpayesSortie(payload.impayesSortie),
    alerteImpayes: optionalText(payload.alerteImpayes),
    journal: decodeJournal(payload.journal),
  };
}

export async function attribuerLogementApi(
  input: AttribuerLogementInput,
): Promise<AttributionApiResult> {
  const result = await apiRequest(
    `/logements/${input.logementId}/attribution`,
    decodeAttribution,
    {
      method: 'POST',
      body: JSON.stringify({
        candidatId: input.candidatId,
        locataireId: input.locataireId,
        nouveauLocataire: input.nouveauLocataire
          ? {
              ...input.nouveauLocataire,
              typeIdentite: input.nouveauLocataire.typeIdentite ?? 'CNI',
              numeroIdentite: input.nouveauLocataire.numeroIdentite ?? '',
            }
          : undefined,
        bail: input.bail,
        modeVersementEntree: input.modeVersementEntree,
        motifsQuittancesEntree: input.motifsQuittancesEntree,
        fraisEntreeSplit: input.fraisEntreeSplit,
        dureeMoisDefaut: input.dureeMoisDefaut,
      }),
    },
  );
  if (!result) throw new Error('Aucune réponse après l’attribution.');
  return result;
}

export async function libererLogementApi(
  input: LibererLogementInput,
): Promise<LiberationApiResult> {
  const result = await apiRequest(
    `/logements/${input.logementId}/liberation`,
    decodeLiberation,
    {
      method: 'POST',
      body: JSON.stringify({
        dateSortie: input.dateSortie,
        loyerDemande: input.loyerDemande,
        travauxRemiseEnEtat: input.travauxRemiseEnEtat,
        etatDesLieuxSortie: input.etatDesLieuxSortie
          ? {
              type: 'SORTIE',
              date: input.etatDesLieuxSortie.date,
              observations: input.etatDesLieuxSortie.observations,
              photos: [],
            }
          : undefined,
      }),
    },
  );
  if (!result) throw new Error('Aucune réponse après la libération.');
  return result;
}

export async function convertirCandidatApi(
  candidatId: number,
  input: Omit<AttribuerLogementInput, 'logementId' | 'candidatId'>,
): Promise<AttributionApiResult> {
  const result = await apiRequest(
    `/candidates/${candidatId}/transformation`,
    decodeAttribution,
    {
      method: 'POST',
      body: JSON.stringify({
        locataireId: input.locataireId,
        nouveauLocataire: input.nouveauLocataire
          ? {
              ...input.nouveauLocataire,
              typeIdentite: input.nouveauLocataire.typeIdentite ?? 'CNI',
              numeroIdentite: input.nouveauLocataire.numeroIdentite ?? '',
            }
          : undefined,
        bail: input.bail,
        modeVersementEntree: input.modeVersementEntree,
        motifsQuittancesEntree: input.motifsQuittancesEntree,
        fraisEntreeSplit: input.fraisEntreeSplit,
        dureeMoisDefaut: input.dureeMoisDefaut,
      }),
    },
  );
  if (!result) throw new Error('Aucune rǸponse apr��s la transformation du candidat.');
  return result;
}
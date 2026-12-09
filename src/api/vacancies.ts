import type { Candidat, EncaissementVisite, Logement, StatutVisite } from '@/types';
import { apiRequest } from './client';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function integer(value: unknown, name: string): number {
  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed)) throw new Error(`Valeur entière API invalide : ${name}.`);
  return parsed;
}

function decodeUnit(value: unknown): Logement {
  if (
    !isRecord(value)
    || !['OCCUPE', 'VACANT', 'EN_TRAVAUX'].includes(String(value.status))
    || typeof value.code !== 'string'
    || typeof value.designation !== 'string'
    || typeof value.unit_type !== 'string'
  ) {
    throw new Error('Données de logement vacant API invalides.');
  }
  return {
    id: integer(value.id, 'id logement'),
    code: value.code,
    proprieteId: integer(value.property_id, 'id propriété'),
    designation: value.designation,
    type: value.unit_type,
    description: typeof value.description === 'string' ? value.description : undefined,
    loyerMensuel: integer(value.monthly_rent, 'loyer mensuel'),
    statut: value.status as Logement['statut'],
    compteurEau: typeof value.water_meter === 'string' ? value.water_meter : undefined,
    compteurElectricite: typeof value.electricity_meter === 'string' ? value.electricity_meter : undefined,
    dateLiberation: typeof value.release_date === 'string' ? value.release_date.slice(0, 10) : undefined,
    etat: typeof value.condition === 'string' ? value.condition : undefined,
    tauxCommissionSpecifique: value.commission_percent == null
      ? undefined
      : integer(value.commission_percent, 'taux commission'),
    aConfigurer: value.needs_configuration === true,
  };
}

function decodeCandidate(value: unknown): Candidat {
  if (
    !isRecord(value)
    || !['PLANIFIEE', 'EFFECTUEE', 'ANNULEE', 'ACCEPTEE'].includes(String(value.visit_status))
    || !['APPEL', 'WHATSAPP'].includes(String(value.contact_channel))
    || typeof value.name !== 'string'
    || typeof value.first_name !== 'string'
    || typeof value.phone !== 'string'
    || typeof value.visit_date !== 'string'
    || typeof value.visit_time !== 'string'
  ) {
    throw new Error('Données de candidat API invalides.');
  }
  return {
    id: integer(value.id, 'id candidat'),
    nom: value.name,
    prenom: value.first_name,
    telephone: value.phone,
    logementViseId: integer(value.target_unit_id, 'id logement candidat'),
    dateVisite: value.visit_date.slice(0, 10),
    heureVisite: value.visit_time.slice(0, 5),
    canalContact: value.contact_channel as Candidat['canalContact'],
    agentId: integer(value.agent_id, 'id agent'),
    statutVisite: value.visit_status as Candidat['statutVisite'],
    transformeEnLocataire: value.converted === true,
    locataireId: value.tenant_id == null ? undefined : integer(value.tenant_id, 'id locataire'),
    enregistreParId: integer(value.created_by, 'crǸǸ par'),
    dateEnregistrement: typeof value.created_at === 'string' ? value.created_at : '',
    encaissementVisiteId: value.encaissementVisiteId == null
      ? undefined
      : integer(value.encaissementVisiteId, 'id encaissement visite'),
  };
}

function decodeVisitPayment(value: unknown): EncaissementVisite {
  if (
    !isRecord(value)
    || typeof value.dateEncaissement !== 'string'
    || (value.mode !== 'ESPECES' && value.mode !== 'MOBILE_MONEY')
  ) {
    throw new Error('DonnǸes de frais de visite API invalides.');
  }
  return {
    id: integer(value.id, 'id encaissement'),
    candidatId: integer(value.candidatId, 'id candidat encaissement'),
    montant: integer(value.montant, 'montant encaissement'),
    dateEncaissement: value.dateEncaissement.slice(0, 10),
    mode: value.mode,
    utilisateurId: integer(value.utilisateurId, 'utilisateur encaissement'),
  };
}

export async function chargerVacantsApi(): Promise<Logement[]> {
  const units = await apiRequest(
    '/vacants',
    (payload) => {
      if (!isRecord(payload) || !Array.isArray(payload.data)) {
        throw new Error('Réponse de liste des logements vacants API invalide.');
      }
      return payload.data.map(decodeUnit);
    },
  );
  if (!units) throw new Error('Aucune liste de logements vacants reçue.');
  return units;
}

export async function ajouterCandidatApi(
  input: Omit<Candidat, 'id' | 'statutVisite' | 'transformeEnLocataire' | 'enregistreParId' | 'dateEnregistrement'>,
): Promise<Candidat> {
  const candidate = await apiRequest(
    '/candidates',
    (payload) => {
      if (!isRecord(payload) || !('data' in payload)) {
        throw new Error('Réponse de création du candidat API invalide.');
      }
      return decodeCandidate(payload.data);
    },
    {
      method: 'POST',
      body: JSON.stringify({
        name: input.nom,
        firstName: input.prenom,
        phone: input.telephone,
        targetUnitId: input.logementViseId,
        visitDate: input.dateVisite,
        visitTime: input.heureVisite,
        contactChannel: input.canalContact,
      }),
    },
  );
  if (!candidate) throw new Error('Aucun candidat retourné après création.');
  return candidate;
}

export async function chargerCandidatsApi(
  filtres: { statutVisite?: StatutVisite; logementViseId?: number } = {},
): Promise<Candidat[]> {
  const params = new URLSearchParams({ pageSize: '100' });
  if (filtres.statutVisite) params.set('statutVisite', filtres.statutVisite);
  if (filtres.logementViseId) params.set('logementViseId', String(filtres.logementViseId));
  const candidats = await apiRequest(
    `/candidates?${params.toString()}`,
    (payload) => {
      if (!isRecord(payload) || !Array.isArray(payload.data)) {
        throw new Error('RǸponse de liste des candidats API invalide.');
      }
      return payload.data.map(decodeCandidate);
    },
  );
  if (!candidats) throw new Error('Aucune liste de candidats re��ue.');
  return candidats;
}

export async function modifierCandidatApi(
  candidatId: number,
  modifications: {
    statutVisite?: StatutVisite;
    dateVisite?: string;
    heureVisite?: string;
    commentaire?: string;
  },
): Promise<Candidat> {
  const candidat = await apiRequest(
    `/candidates/${candidatId}`,
    (payload) => {
      if (!isRecord(payload) || !('data' in payload)) {
        throw new Error('RǸponse de modification du candidat API invalide.');
      }
      return decodeCandidate(payload.data);
    },
    { method: 'PATCH', body: JSON.stringify(modifications) },
  );
  if (!candidat) throw new Error('Aucun candidat re��u apr��s modification.');
  return candidat;
}

export async function encaisserFraisVisiteApi(
  candidatId: number,
  paiement: { montant: number; mode: 'ESPECES' | 'MOBILE_MONEY'; date: string },
): Promise<EncaissementVisite> {
  const encaissement = await apiRequest(
    `/candidates/${candidatId}/frais-visite`,
    (payload) => {
      if (!isRecord(payload) || !('data' in payload)) {
        throw new Error('RǸponse d�?Tencaissement de visite API invalide.');
      }
      return decodeVisitPayment(payload.data);
    },
    { method: 'POST', body: JSON.stringify(paiement) },
  );
  if (!encaissement) throw new Error('Aucun encaissement re��u apr��s enregistrement.');
  return encaissement;
}
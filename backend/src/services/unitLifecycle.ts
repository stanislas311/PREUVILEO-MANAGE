import { randomUUID } from 'node:crypto';
import type { DatabaseClient } from '../db/pool.js';
import { ApiError } from '../http/errors.js';
import { amountInFrenchWords } from './moneyWords.js';
import { planRentAllocation } from './paymentLogic.js';
import type { AuthContext } from '../security/auth.js';

type Row = Record<string, any>;

export interface UnitAssignmentInput {
  candidatId?: number;
  locataireId?: number;
  nouveauLocataire?: {
    nom: string;
    prenom: string;
    telephone: string;
    telephoneSecondaire?: string;
    typeIdentite: 'CNI' | 'Passeport' | 'Attestation';
    numeroIdentite: string;
    dateExpirationPiece?: string;
    dateDelivrancePiece?: string;
    profession?: string;
  };
  bail: {
    dateEntree: string;
    dateSortie?: string;
    loyerConvenu: number;
    moisCaution: number;
    montantCaution?: number;
    moisAvance: number;
    montantAvance?: number;
    fraisEntree?: number;
  };
  modeVersementEntree?: 'COMBINE' | 'SEPARE';
  motifsQuittancesEntree?: {
    combinee?: string;
    caution?: string;
    avance?: string;
  };
  fraisEntreeSplit?: {
    nombreParties: 2 | 3;
    partDemarcheur: number;
    partProprietaire: number;
    partEntreprise?: number;
  };
  dureeMoisDefaut?: number;
}

export interface UnitReleaseInput {
  dateSortie?: string;
  loyerDemande?: number;
  travauxRemiseEnEtat?: {
    description?: string;
    montant: number;
    date?: string;
    accordProprietaire?: boolean;
    justificatifs?: string[];
  };
  etatDesLieuxSortie?: {
    type?: 'ENTREE' | 'SORTIE';
    date?: string;
    observations?: string;
    photos?: string[];
  };
}

function ymd(value: unknown): string {
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  return String(value ?? '').slice(0, 10);
}

function dateTime(value: unknown): string {
  if (value instanceof Date) return value.toISOString();
  return String(value ?? '');
}

function integer(value: unknown, label: string): number {
  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed)) {
    throw new ApiError(500, 'INVALID_STORED_VALUE', `Valeur enregistrée invalide : ${label}.`);
  }
  return parsed;
}

function isIsoDate(value: string | undefined): value is string {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year
    && date.getUTCMonth() === month - 1
    && date.getUTCDate() === day;
}

function assertMoney(value: number, label: string, positive = false): void {
  if (!Number.isSafeInteger(value) || (positive ? value <= 0 : value < 0)) {
    throw new ApiError(400, 'INVALID_AMOUNT', `${label} est invalide.`);
  }
}

function addMonthsToEnd(dateEntree: string, months: number): string {
  const [year, month] = dateEntree.split('-').map(Number);
  const end = new Date(Date.UTC(year, month - 1 + months, 0));
  return end.toISOString().slice(0, 10);
}

async function paymentDayFor(client: DatabaseClient): Promise<number> {
  const { rows } = await client.query<{ day: string | null }>(
    `SELECT config->'rules'->>'limitePaiementMensuel' AS day
     FROM app_settings WHERE singleton = TRUE`,
  );
  const day = Number(rows[0]?.day);
  return Number.isInteger(day) && day >= 1 && day <= 28 ? day : 10;
}

async function insertDueDates(
  client: DatabaseClient,
  leaseId: number,
  rent: number,
  startDate: string,
  endDate: string,
  paymentDay: number,
): Promise<void> {
  const start = new Date(`${startDate}T00:00:00.000Z`);
  const end = new Date(`${endDate}T00:00:00.000Z`);
  if (end < start) {
    throw new ApiError(400, 'INVALID_DATE_RANGE', 'La fin du bail doit suivre son début.');
  }
  const firstMonth = Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), 1);
  const lastMonth = Date.UTC(end.getUTCFullYear(), end.getUTCMonth(), 1);
  const months = (new Date(lastMonth).getUTCFullYear() - new Date(firstMonth).getUTCFullYear()) * 12
    + new Date(lastMonth).getUTCMonth() - new Date(firstMonth).getUTCMonth() + 1;
  if (months > 120) {
    throw new ApiError(400, 'INVALID_DATE_RANGE', 'La durée du bail ne peut pas dépasser 120 mois.');
  }

  for (let offset = 0; offset < months; offset += 1) {
    const dueMonth = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + offset, 1));
    const year = dueMonth.getUTCFullYear();
    const month = dueMonth.getUTCMonth() + 1;
    const dueDate = `${year}-${String(month).padStart(2, '0')}-${String(paymentDay).padStart(2, '0')}`;
    await client.query(
      `INSERT INTO due_dates (lease_id, month, year, amount, due_date, status)
       VALUES ($1, $2, $3, $4, $5::date, 'A_ECHOIR')`,
      [leaseId, month, year, rent, dueDate],
    );
  }
}

async function insertAudit(
  client: DatabaseClient,
  auth: AuthContext,
  action: string,
  entity: string,
  entityId: number,
  details: string,
): Promise<Row> {
  const { rows } = await client.query(
    `INSERT INTO audit_log (user_id, user_name, action, entity, entity_id, details)
     VALUES ($1, $2, $3, $4, $5, $6::jsonb) RETURNING *`,
    [auth.userId, `${auth.firstName} ${auth.name}`, action, entity, entityId, JSON.stringify(details)],
  );
  return rows[0];
}

async function nextReceiptNumber(client: DatabaseClient): Promise<number> {
  await client.query(
    `INSERT INTO receipt_counter (singleton, next_number) VALUES (TRUE, 1)
     ON CONFLICT (singleton) DO NOTHING`,
  );
  const { rows } = await client.query<{ next_number: number }>(
    'SELECT next_number FROM receipt_counter WHERE singleton = TRUE FOR UPDATE',
  );
  const number = Number(rows[0]?.next_number);
  if (!Number.isSafeInteger(number) || number < 1) {
    throw new Error('Le compteur de quittances est indisponible.');
  }
  await client.query('UPDATE receipt_counter SET next_number = $1 WHERE singleton = TRUE', [number + 1]);
  return number;
}

async function outstandingFor(client: DatabaseClient, leaseId: number): Promise<number> {
  const { rows } = await client.query<{ balance: string }>(
    `SELECT COALESCE(SUM(amount - paid_amount), 0)::text AS balance
     FROM due_dates WHERE lease_id = $1`,
    [leaseId],
  );
  return Number(rows[0]?.balance ?? 0);
}

async function insertReceipt(
  client: DatabaseClient,
  input: {
    paymentId: number;
    lease: Row;
    amount: number;
    coveredPeriod: string;
    motif: string;
    advanceAmount: number;
    outstanding: number;
    paidOn: string;
    mode: string;
  },
): Promise<Row> {
  const number = await nextReceiptNumber(client);
  const { rows } = await client.query(
    `INSERT INTO receipts
     (number, payment_id, issued_on, tenant_id, unit_id, owner_id, covered_period,
      amount, amount_words, reason, advance_amount, balance_amount, mode, remaining_balance)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)
     RETURNING *`,
    [
      number,
      input.paymentId,
      input.paidOn,
      input.lease.tenant_id,
      input.lease.unit_id,
      input.lease.owner_id,
      input.coveredPeriod,
      input.amount,
      amountInFrenchWords(input.amount),
      input.motif,
      input.advanceAmount,
      input.outstanding,
      input.mode,
      input.outstanding,
    ],
  );
  return rows[0];
}

async function allocateAdvance(
  client: DatabaseClient,
  leaseId: number,
  tenantId: number,
  paymentId: number,
  amount: number,
  paidOn: string,
): Promise<{ allocations: Row[]; advances: Row[]; covered: Array<{ month: number; year: number }> }> {
  const { rows: dueRows } = await client.query<{
    id: number;
    month: number;
    year: number;
    amount: number;
    paid_amount: number;
  }>(
    `SELECT id, month, year, amount, paid_amount FROM due_dates
     WHERE lease_id = $1 AND paid_amount < amount
     ORDER BY due_date, id FOR UPDATE`,
    [leaseId],
  );
  const plan = planRentAllocation(amount, dueRows);
  const allocations: Row[] = [];
  for (const allocation of plan.allocations) {
    await client.query(
      `UPDATE due_dates SET paid_amount = paid_amount + $1,
       status = CASE
         WHEN paid_amount + $1 >= amount THEN 'SOLDEE'
         ELSE 'PARTIELLE'
       END
       WHERE id = $2`,
      [allocation.amount, allocation.dueDateId],
    );
    const { rows } = await client.query(
      `INSERT INTO payment_allocations (payment_id, due_date_id, amount)
       VALUES ($1, $2, $3) RETURNING *`,
      [paymentId, allocation.dueDateId, allocation.amount],
    );
    allocations.push(rows[0]);
  }

  const advances: Row[] = [];
  if (plan.advanceAmount > 0) {
    const { rows } = await client.query(
      `INSERT INTO rent_advances (lease_id, tenant_id, payment_id, amount, created_on)
       VALUES ($1, $2, $3, $4, $5) RETURNING *`,
      [leaseId, tenantId, paymentId, plan.advanceAmount, paidOn],
    );
    advances.push(rows[0]);
  }

  return {
    allocations,
    advances,
    covered: plan.allocations.map(({ month, year }) => ({ month, year })),
  };
}

function formatMonthList(months: Array<{ month: number; year: number }>): string {
  if (!months.length) return 'Avance sur loyer';
  return `Avance, ${months.map(({ month, year }) =>
    `${String(month).padStart(2, '0')}/${year}`).join(', ')}`;
}

function formatMoney(amount: number): string {
  return String(Math.trunc(amount)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
}

function unitLabel(unit: Row): string {
  const designation = String(unit.designation ?? '').trim();
  const code = String(unit.code ?? '').trim();
  if (!code) return designation;
  if (!designation || designation === code) return code;
  return `${designation} (${code})`;
}

function serializeLease(row: Row) {
  return {
    id: integer(row.id, 'bail'),
    locataireId: integer(row.tenant_id, 'locataire du bail'),
    logementId: integer(row.unit_id, 'logement du bail'),
    dateEntree: ymd(row.start_date),
    dateSortie: row.end_date == null ? undefined : ymd(row.end_date),
    loyerConvenu: integer(row.agreed_rent, 'loyer convenu'),
    moisCaution: integer(row.deposit_months, 'mois de caution'),
    montantCaution: integer(row.deposit_amount, 'montant de caution'),
    moisAvance: integer(row.advance_months, 'mois d’avance'),
    montantAvance: integer(row.advance_amount, 'montant d’avance'),
    fraisEntree: integer(row.entry_fee, 'frais d’entrée'),
    statut: row.status,
    dateCreation: ymd(row.created_at),
  };
}

function serializeUnit(row: Row) {
  return {
    id: integer(row.id, 'logement'),
    code: row.code,
    proprieteId: integer(row.property_id, 'propriété du logement'),
    designation: row.designation,
    type: row.unit_type,
    description: row.description ?? undefined,
    loyerMensuel: integer(row.monthly_rent, 'loyer mensuel'),
    statut: row.status,
    compteurEau: row.water_meter ?? undefined,
    compteurElectricite: row.electricity_meter ?? undefined,
    dateLiberation: row.release_date == null ? undefined : ymd(row.release_date),
    etat: row.condition ?? undefined,
    tauxCommissionSpecifique: row.commission_percent == null ? undefined : integer(row.commission_percent, 'commission'),
    aConfigurer: row.needs_configuration === true,
  };
}

function serializeTenant(row: Row) {
  return {
    id: integer(row.id, 'locataire'),
    code: row.code,
    nom: row.name,
    prenom: row.first_name,
    telephone: row.phone,
    telephoneSecondaire: row.secondary_phone ?? undefined,
    typeIdentite: row.identity_type,
    numeroIdentite: row.identity_number,
    dateExpirationPiece: row.identity_expiration == null ? undefined : ymd(row.identity_expiration),
    dateDelivrancePiece: row.identity_issue_date == null ? undefined : ymd(row.identity_issue_date),
    profession: row.profession ?? undefined,
    dateCreation: ymd(row.created_at),
  };
}

function serializeDueDate(row: Row) {
  return {
    id: integer(row.id, 'échéance'),
    bailId: integer(row.lease_id, 'bail de l’échéance'),
    mois: integer(row.month, 'mois'),
    annee: integer(row.year, 'année'),
    montant: integer(row.amount, 'montant de l’échéance'),
    dateLimite: ymd(row.due_date),
    montantPaye: integer(row.paid_amount, 'montant payé'),
    resteDu: Math.max(0, integer(row.amount, 'montant') - integer(row.paid_amount, 'montant payé')),
    statut: row.status,
    penalite: row.penalty == null ? undefined : integer(row.penalty, 'pénalité'),
  };
}

function serializeDeposit(row: Row) {
  return {
    id: integer(row.id, 'caution'),
    bailId: integer(row.lease_id, 'bail de la caution'),
    montantVerse: integer(row.amount_paid, 'montant de la caution'),
    montantRestitue: integer(row.amount_refunded ?? 0, 'montant restitué'),
    dateVersement: ymd(row.paid_on),
    dateRestitution: row.refunded_on == null ? undefined : ymd(row.refunded_on),
    montantTravauxDeduits: integer(row.work_deductions ?? 0, 'travaux déduits'),
    statut: row.status,
  };
}

function serializePayment(row: Row) {
  return {
    id: integer(row.id, 'paiement'),
    bailId: integer(row.lease_id, 'bail du paiement'),
    locataireId: integer(row.tenant_id, 'locataire du paiement'),
    montant: integer(row.amount, 'montant du paiement'),
    datePaiement: ymd(row.paid_on),
    mode: row.mode,
    referenceMM: row.reference_mm ?? undefined,
    annule: row.cancelled === true,
    confirmeDoublon: row.duplicate_confirmed === true,
    utilisateurSaisieId: integer(row.created_by, 'auteur du paiement'),
    dateSaisie: dateTime(row.created_at),
  };
}

function serializeReceipt(row: Row) {
  return {
    id: integer(row.id, 'quittance'),
    numero: integer(row.number, 'numéro de quittance'),
    paiementId: integer(row.payment_id, 'paiement de la quittance'),
    dateEmission: ymd(row.issued_on),
    locataireId: integer(row.tenant_id, 'locataire de la quittance'),
    logementId: integer(row.unit_id, 'logement de la quittance'),
    proprietaireId: integer(row.owner_id, 'propriétaire de la quittance'),
    periodeCouverte: row.covered_period,
    montant: integer(row.amount, 'montant de la quittance'),
    montantEnLettres: row.amount_words,
    motif: row.reason ?? undefined,
    avance: integer(row.advance_amount ?? 0, 'avance de la quittance'),
    reste: integer(row.balance_amount ?? 0, 'reste de la quittance'),
    modePaiement: row.mode,
    referenceMM: row.reference_mm ?? undefined,
    soldeRestantDu: integer(row.remaining_balance ?? 0, 'solde restant'),
    annulee: row.cancelled === true,
    estDuplicata: row.duplicate === true,
  };
}

function serializeAllocation(row: Row) {
  return {
    id: integer(row.id, 'affectation'),
    paiementId: integer(row.payment_id, 'paiement de l’affectation'),
    echeanceId: integer(row.due_date_id, 'échéance de l’affectation'),
    montant: integer(row.amount, 'montant affecté'),
  };
}

function serializeAdvance(row: Row) {
  return {
    id: integer(row.id, 'avance'),
    bailId: integer(row.lease_id, 'bail de l’avance'),
    locataireId: integer(row.tenant_id, 'locataire de l’avance'),
    paiementId: integer(row.payment_id, 'paiement de l’avance'),
    montant: integer(row.amount, 'montant de l’avance'),
    date: ymd(row.created_on),
  };
}

function serializeEntryFee(row: Row) {
  return {
    id: integer(row.id, 'frais d’entrée'),
    bailId: integer(row.lease_id, 'bail des frais d’entrée'),
    montantTotal: integer(row.total_amount, 'montant des frais d’entrée'),
    nombreParties: integer(row.parts_count, 'nombre de parties'),
    partDemarcheur: integer(row.agent_amount, 'part du démarcheur'),
    partProprietaire: integer(row.owner_amount, 'part du propriétaire'),
    partEntreprise: row.company_amount == null ? undefined : integer(row.company_amount, 'part de l’entreprise'),
    dateReglement: ymd(row.settled_on),
  };
}

function serializeWork(row: Row) {
  return {
    id: integer(row.id, 'travaux'),
    logementId: integer(row.unit_id, 'logement des travaux'),
    proprieteId: integer(row.property_id, 'propriété des travaux'),
    nature: row.nature ?? undefined,
    description: row.description,
    montant: integer(row.amount, 'montant des travaux'),
    date: ymd(row.work_date),
    statut: row.status,
    estRemiseEnEtat: row.is_make_good === true,
    bailId: row.lease_id == null ? undefined : integer(row.lease_id, 'bail des travaux'),
    accordProprietaire: row.owner_approval === true,
    justificatifs: Array.isArray(row.justifications) ? row.justifications : [],
  };
}

function serializeAudit(row: Row) {
  return {
    id: integer(row.id, 'journal'),
    utilisateurId: integer(row.user_id, 'auteur du journal'),
    utilisateurNom: row.user_name,
    dateHeure: dateTime(row.occurred_at),
    action: row.action,
    entite: row.entity,
    entiteId: integer(row.entity_id, 'élément du journal'),
    details: typeof row.details === 'string' ? row.details : JSON.stringify(row.details ?? ''),
  };
}

async function loadUnit(client: DatabaseClient, unitId: number): Promise<Row> {
  const { rows } = await client.query<Row>(
    `SELECT u.*, p.owner_id FROM units u
     JOIN properties p ON p.id = u.property_id
     WHERE u.id = $1 FOR UPDATE OF u`,
    [unitId],
  );
  if (!rows[0]) throw new ApiError(404, 'NOT_FOUND', 'Logement introuvable.');
  return rows[0];
}

async function loadTenant(client: DatabaseClient, tenantId: number): Promise<Row> {
  const { rows } = await client.query<Row>('SELECT * FROM tenants WHERE id = $1', [tenantId]);
  if (!rows[0]) throw new ApiError(404, 'NOT_FOUND', 'Locataire introuvable.');
  return rows[0];
}

function validateIdentity(input: NonNullable<UnitAssignmentInput['nouveauLocataire']>): void {
  const number = input.numeroIdentite?.trim() ?? '';
  if (!number) {
    throw new ApiError(400, 'IDENTITY_NUMBER_REQUIRED', 'Le numéro de la pièce d’identité est obligatoire.');
  }
  if (input.typeIdentite === 'Passeport' && !isIsoDate(input.dateExpirationPiece)) {
    throw new ApiError(400, 'IDENTITY_EXPIRATION_REQUIRED', 'La date d’expiration du passeport est obligatoire.');
  }
  if (input.typeIdentite === 'Attestation' && !isIsoDate(input.dateDelivrancePiece)) {
    throw new ApiError(400, 'IDENTITY_ISSUE_DATE_REQUIRED', 'La date de délivrance de l’attestation est obligatoire.');
  }
}

export async function assignUnit(
  client: DatabaseClient,
  auth: AuthContext,
  unitId: number,
  input: UnitAssignmentInput,
) {
  const unit = await loadUnit(client, unitId);
  if (!withinScope(auth, unit)) {
    throw new ApiError(403, 'FORBIDDEN', 'Ce logement est hors du périmètre autorisé.');
  }
  if (unit.status === 'EN_TRAVAUX') {
    throw new ApiError(409, 'UNIT_UNDER_WORK', 'Ce logement est en travaux et ne peut pas être attribué.');
  }

  const activeLease = await client.query(
    "SELECT id FROM leases WHERE unit_id = $1 AND status = 'ACTIF' FOR UPDATE",
    [unitId],
  );
  if (activeLease.rowCount) {
    throw new ApiError(409, 'UNIT_NOT_VACANT', 'Ce logement est déjà occupé par un bail actif.');
  }

  const sources = [input.candidatId, input.locataireId, input.nouveauLocataire].filter(
    (value) => value !== undefined,
  );
  if (sources.length !== 1) {
    throw new ApiError(400, 'TENANT_SOURCE_REQUIRED', 'Indiquez un candidat, un locataire existant ou un nouveau locataire.');
  }

  const journal: Row[] = [];
  let tenant: Row;
  if (input.candidatId !== undefined) {
    const { rows } = await client.query<Row>(
      'SELECT * FROM candidates WHERE id = $1 FOR UPDATE',
      [input.candidatId],
    );
    const candidate = rows[0];
    if (!candidate) throw new ApiError(404, 'NOT_FOUND', 'Candidat introuvable.');
    if (Number(candidate.target_unit_id) !== unitId) {
      throw new ApiError(400, 'CANDIDATE_UNIT_MISMATCH', 'Le candidat ne vise pas ce logement.');
    }
    if (candidate.converted === true && candidate.tenant_id != null) {
      tenant = await loadTenant(client, Number(candidate.tenant_id));
    } else {
      if (candidate.visit_status !== 'ACCEPTEE') {
        throw new ApiError(422, 'CANDIDATE_NOT_ACCEPTED', 'Le candidat doit avoir accepté la visite.');
      }
      const visitPayment = await client.query(
        'SELECT 1 FROM visit_payments WHERE candidate_id = $1',
        [input.candidatId],
      );
      if (!visitPayment.rowCount) {
        throw new ApiError(422, 'VISIT_FEE_UNPAID', 'Les frais de visite doivent être réglés avant la conversion.');
      }
      const { rows: created } = await client.query<Row>(
        `INSERT INTO tenants
         (code, name, first_name, phone, identity_type, identity_number, created_at)
         VALUES ($1, $2, $3, $4, 'CNI', '', CURRENT_DATE) RETURNING *`,
        [
          `LOC-${randomUUID().toUpperCase()}`,
          candidate.name,
          candidate.first_name,
          candidate.phone,
        ],
      );
      tenant = created[0];
      await client.query(
        'UPDATE candidates SET converted = TRUE, tenant_id = $1 WHERE id = $2',
        [tenant.id, candidate.id],
      );
      journal.push(await insertAudit(
        client,
        auth,
        'CONVERSION',
        'candidates',
        Number(candidate.id),
        `${candidate.first_name} ${candidate.name} converti en locataire ${tenant.code}.`,
      ));
    }
  } else if (input.locataireId !== undefined) {
    tenant = await loadTenant(client, input.locataireId);
  } else {
    const nouveau = input.nouveauLocataire!;
    validateIdentity(nouveau);
    const { rows } = await client.query<Row>(
      `INSERT INTO tenants
       (code, name, first_name, phone, secondary_phone, identity_type, identity_number,
        identity_expiration, identity_issue_date, profession, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, CURRENT_DATE)
       RETURNING *`,
      [
        `LOC-${randomUUID().toUpperCase()}`,
        nouveau.nom.trim(),
        nouveau.prenom.trim(),
        nouveau.telephone.trim(),
        nouveau.telephoneSecondaire?.trim() || null,
        nouveau.typeIdentite,
        nouveau.numeroIdentite.trim(),
        nouveau.typeIdentite === 'Passeport' ? nouveau.dateExpirationPiece : null,
        nouveau.typeIdentite === 'Attestation' ? nouveau.dateDelivrancePiece : null,
        nouveau.profession?.trim() || null,
      ],
    );
    tenant = rows[0];
    journal.push(await insertAudit(
      client,
      auth,
      'CREATION',
      'tenants',
      Number(tenant.id),
      `${tenant.first_name} ${tenant.name} (${tenant.code}), téléphone ${tenant.phone}.`,
    ));
  }

  const bailInput = input.bail;
  if (!isIsoDate(bailInput.dateEntree)) {
    throw new ApiError(400, 'INVALID_DATE', 'La date d’entrée du bail est invalide.');
  }
  if (bailInput.dateSortie !== undefined && bailInput.dateSortie !== '' && !isIsoDate(bailInput.dateSortie)) {
    throw new ApiError(400, 'INVALID_DATE', 'La date de sortie du bail est invalide.');
  }
  if (bailInput.dateSortie && bailInput.dateSortie < bailInput.dateEntree) {
    throw new ApiError(400, 'INVALID_DATE_RANGE', 'La date de sortie ne peut pas précéder la date d’entrée.');
  }

  assertMoney(bailInput.loyerConvenu, 'Le loyer convenu', true);
  if (!Number.isSafeInteger(bailInput.moisCaution) || bailInput.moisCaution < 0) {
    throw new ApiError(400, 'INVALID_DEPOSIT', 'Le nombre de mois de caution est invalide.');
  }
  if (!Number.isSafeInteger(bailInput.moisAvance) || bailInput.moisAvance < 0) {
    throw new ApiError(400, 'INVALID_ADVANCE', 'Le nombre de mois d’avance est invalide.');
  }

  const montantCaution = bailInput.montantCaution ?? bailInput.loyerConvenu * bailInput.moisCaution;
  const montantAvance = bailInput.montantAvance ?? bailInput.loyerConvenu * bailInput.moisAvance;
  assertMoney(montantCaution, 'Le montant de la caution');
  assertMoney(montantAvance, 'Le montant de l’avance');
  if (montantCaution !== bailInput.loyerConvenu * bailInput.moisCaution) {
    throw new ApiError(422, 'INVALID_DEPOSIT', 'La caution doit correspondre au nombre de mois de loyer.');
  }
  if (montantAvance !== bailInput.loyerConvenu * bailInput.moisAvance) {
    throw new ApiError(422, 'INVALID_ADVANCE', 'L’avance doit correspondre au nombre de mois de loyer.');
  }

  const fraisEntree = bailInput.fraisEntree ?? bailInput.loyerConvenu;
  assertMoney(fraisEntree, 'Le montant des frais d’entrée');
  if (fraisEntree !== 0 && fraisEntree !== bailInput.loyerConvenu) {
    throw new ApiError(422, 'INVALID_ENTRY_FEE', 'Les frais d’entrée doivent représenter un mois de loyer.');
  }
  if (fraisEntree > 0 && !input.fraisEntreeSplit) {
    throw new ApiError(400, 'ENTRY_FEE_SPLIT_REQUIRED', 'La répartition des frais d’entrée est obligatoire.');
  }
  if (input.fraisEntreeSplit && fraisEntree > 0) {
    const split = input.fraisEntreeSplit;
    if (split.nombreParties !== 2 && split.nombreParties !== 3) {
      throw new ApiError(400, 'INVALID_ENTRY_FEE_SPLIT', 'La répartition doit comporter 2 ou 3 parties.');
    }
    assertMoney(split.partDemarcheur, 'La part du démarcheur');
    assertMoney(split.partProprietaire, 'La part du propriétaire');
    const company = split.partEntreprise ?? 0;
    assertMoney(company, 'La part de l’entreprise');
    if (split.nombreParties === 2 && company !== 0) {
      throw new ApiError(400, 'INVALID_ENTRY_FEE_SPLIT', 'Une répartition à 2 parties ne comporte pas de part entreprise.');
    }
    if (split.partDemarcheur + split.partProprietaire + company !== bailInput.loyerConvenu) {
      throw new ApiError(422, 'INVALID_ENTRY_FEE_SPLIT', 'La somme des parts doit égaler un mois de loyer.');
    }
  }

  const duration = input.dureeMoisDefaut ?? 12;
  if (!Number.isSafeInteger(duration) || duration < 1) {
    throw new ApiError(400, 'INVALID_DURATION', 'La durée du bail est invalide.');
  }
  const endDate = bailInput.dateSortie || addMonthsToEnd(bailInput.dateEntree, duration);
  const paymentDay = await paymentDayFor(client);

  const { rows: leaseRows } = await client.query<Row>(
    `INSERT INTO leases
     (tenant_id, unit_id, start_date, end_date, agreed_rent, deposit_months,
      deposit_amount, advance_months, advance_amount, entry_fee, status)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, 'ACTIF')
     RETURNING *, $11::bigint AS owner_id`,
    [
      tenant.id,
      unitId,
      bailInput.dateEntree,
      endDate,
      bailInput.loyerConvenu,
      bailInput.moisCaution,
      montantCaution,
      bailInput.moisAvance,
      montantAvance,
      fraisEntree,
      unit.owner_id,
    ],
  );
  const lease = leaseRows[0];
  const leaseId = Number(lease.id);

  await insertDueDates(client, leaseId, bailInput.loyerConvenu, bailInput.dateEntree, endDate, paymentDay);
  const { rows: unitRows } = await client.query<Row>(
    `UPDATE units SET status = 'OCCUPE', release_date = NULL WHERE id = $1 RETURNING *`,
    [unitId],
  );
  const updatedUnit = unitRows[0];

  const { rows: depositRows } = await client.query<Row>(
    `INSERT INTO deposits (lease_id, amount_paid, paid_on, status)
     VALUES ($1, $2, $3, 'ACTIVE') RETURNING *`,
    [leaseId, montantCaution, bailInput.dateEntree],
  );
  const deposit = depositRows[0];

  let entryFee: Row | undefined;
  if (fraisEntree > 0 && input.fraisEntreeSplit) {
    const split = input.fraisEntreeSplit;
    const { rows } = await client.query<Row>(
      `INSERT INTO entry_fees
       (lease_id, total_amount, parts_count, agent_amount, owner_amount, company_amount, settled_on)
       VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING *`,
      [
        leaseId,
        fraisEntree,
        split.nombreParties,
        split.partDemarcheur,
        split.partProprietaire,
        split.nombreParties === 3 ? split.partEntreprise ?? 0 : null,
        bailInput.dateEntree,
      ],
    );
    entryFee = rows[0];
  }

  const payments: Row[] = [];
  const receipts: Row[] = [];
  const allocations: Row[] = [];
  const advances: Row[] = [];
  const modeVersement = input.modeVersementEntree ?? 'COMBINE';
  const paymentMode = 'ESPECES';
  const totalEntree = montantCaution + montantAvance + fraisEntree;
  const combined = modeVersement === 'COMBINE' && totalEntree > 0;
  const entryDetail = [
    montantCaution > 0 ? `Caution ${bailInput.moisCaution} mois : ${formatMoney(montantCaution)} FCFA` : null,
    montantAvance > 0 ? `Avance ${bailInput.moisAvance} mois : ${formatMoney(montantAvance)} FCFA` : null,
    fraisEntree > 0 ? `Frais d'entrée : ${formatMoney(fraisEntree)} FCFA` : null,
  ].filter((item): item is string => item !== null);
  const entryCovered = [
    montantCaution > 0 ? `Caution ${bailInput.moisCaution} mois` : null,
    montantAvance > 0 ? `Avance ${bailInput.moisAvance} mois` : null,
    fraisEntree > 0 ? "Frais d'entrée" : null,
  ].filter((item): item is string => item !== null);

  if (combined) {
    const amount = totalEntree;
    const { rows } = await client.query<Row>(
      `INSERT INTO payments
       (lease_id, tenant_id, amount, paid_on, mode, kind, created_by)
       VALUES ($1, $2, $3, $4, $5, 'AVANCE_ENTREE', $6) RETURNING *`,
      [leaseId, tenant.id, amount, bailInput.dateEntree, paymentMode, auth.userId],
    );
    const payment = rows[0];
    payments.push(payment);
    if (montantAvance > 0) {
      const allocationResult = await allocateAdvance(
        client,
        leaseId,
        Number(tenant.id),
        Number(payment.id),
        montantAvance,
        bailInput.dateEntree,
      );
      allocations.push(...allocationResult.allocations);
      advances.push(...allocationResult.advances);
    }
    const outstanding = await outstandingFor(client, leaseId);
    const covered = entryCovered.join(' + ');
    const custom = input.motifsQuittancesEntree?.combinee?.trim();
    const motif = custom
      ? `${custom} — ${entryDetail.join(' ; ')}`
      : `${entryDetail.join(' ; ')}, ${unitLabel(unit)}`;
    const receipt = await insertReceipt(client, {
      paymentId: Number(payment.id),
      lease,
      amount,
      coveredPeriod: covered,
      motif,
      advanceAmount: montantAvance,
      outstanding,
      paidOn: bailInput.dateEntree,
      mode: paymentMode,
    });
    receipts.push(receipt);
  } else {
    if (montantCaution > 0) {
      const { rows } = await client.query<Row>(
        `INSERT INTO payments
         (lease_id, tenant_id, amount, paid_on, mode, kind, created_by)
         VALUES ($1, $2, $3, $4, $5, 'CAUTION', $6) RETURNING *`,
        [leaseId, tenant.id, montantCaution, bailInput.dateEntree, paymentMode, auth.userId],
      );
      const payment = rows[0];
      payments.push(payment);
      const outstanding = await outstandingFor(client, leaseId);
      const covered = `Caution (${bailInput.moisCaution} mois)`;
      const custom = input.motifsQuittancesEntree?.caution?.trim();
      const receipt = await insertReceipt(client, {
        paymentId: Number(payment.id),
        lease,
        amount: montantCaution,
        coveredPeriod: covered,
        motif: custom
          ? `${custom} — Caution : ${formatMoney(montantCaution)} FCFA`
          : `Caution : ${formatMoney(montantCaution)} FCFA, ${unitLabel(unit)}`,
        advanceAmount: 0,
        outstanding,
        paidOn: bailInput.dateEntree,
        mode: paymentMode,
      });
      receipts.push(receipt);
    }

    if (montantAvance > 0) {
      const { rows } = await client.query<Row>(
        `INSERT INTO payments
         (lease_id, tenant_id, amount, paid_on, mode, kind, created_by)
         VALUES ($1, $2, $3, $4, $5, 'AVANCE_ENTREE', $6) RETURNING *`,
        [leaseId, tenant.id, montantAvance, bailInput.dateEntree, paymentMode, auth.userId],
      );
      const payment = rows[0];
      payments.push(payment);
      const allocationResult = await allocateAdvance(
        client,
        leaseId,
        Number(tenant.id),
        Number(payment.id),
        montantAvance,
        bailInput.dateEntree,
      );
      allocations.push(...allocationResult.allocations);
      advances.push(...allocationResult.advances);
      const outstanding = await outstandingFor(client, leaseId);
      const covered = formatMonthList(allocationResult.covered);
      const custom = input.motifsQuittancesEntree?.avance?.trim();
      const receipt = await insertReceipt(client, {
        paymentId: Number(payment.id),
        lease,
        amount: montantAvance,
        coveredPeriod: covered,
        motif: custom
          ? `${custom} — Avance : ${formatMoney(montantAvance)} FCFA`
          : `Avance : ${formatMoney(montantAvance)} FCFA, ${covered}`,
        advanceAmount: montantAvance,
        outstanding,
        paidOn: bailInput.dateEntree,
        mode: paymentMode,
      });
      receipts.push(receipt);
    }

    if (fraisEntree > 0) {
      const { rows } = await client.query<Row>(
        `INSERT INTO payments
         (lease_id, tenant_id, amount, paid_on, mode, kind, created_by)
         VALUES ($1, $2, $3, $4, $5, 'FRAIS_ENTREE', $6) RETURNING *`,
        [leaseId, tenant.id, fraisEntree, bailInput.dateEntree, paymentMode, auth.userId],
      );
      const payment = rows[0];
      payments.push(payment);
      const outstanding = await outstandingFor(client, leaseId);
      const receipt = await insertReceipt(client, {
        paymentId: Number(payment.id),
        lease,
        amount: fraisEntree,
        coveredPeriod: "Frais d'entrée",
        motif: `Frais d'entrée : ${formatMoney(fraisEntree)} FCFA, ${unitLabel(unit)}`,
        advanceAmount: 0,
        outstanding,
        paidOn: bailInput.dateEntree,
        mode: paymentMode,
      });
      receipts.push(receipt);
    }
  }

  journal.push(await insertAudit(
    client,
    auth,
    'ATTRIBUTION',
    'leases',
    leaseId,
    `Logement ${unit.designation} (${unit.code}), locataire ${tenant.first_name} ${tenant.name} (${tenant.code}), entrée ${bailInput.dateEntree}, loyer ${bailInput.loyerConvenu}, caution ${montantCaution}, avance ${montantAvance}, frais d'entrée ${fraisEntree}, ${receipts.length} quittance(s).`,
  ));

  const { rows: dueRows } = await client.query<Row>(
    'SELECT * FROM due_dates WHERE lease_id = $1 ORDER BY due_date, id',
    [leaseId],
  );

  return {
    bail: serializeLease(lease),
    logement: serializeUnit(updatedUnit),
    locataire: serializeTenant(tenant),
    echeances: dueRows.map(serializeDueDate),
    caution: serializeDeposit(deposit),
    paiements: payments.map(serializePayment),
    quittances: receipts.map(serializeReceipt),
    affectations: allocations.map(serializeAllocation),
    avances: advances.map(serializeAdvance),
    fraisEntree: entryFee ? serializeEntryFee(entryFee) : undefined,
    journal: journal.map(serializeAudit),
  };
}

function withinScope(auth: AuthContext, unit: Row): boolean {
  return auth.allowedPropertyIds.length === 0
    || auth.allowedPropertyIds.includes(Number(unit.property_id));
}

export async function releaseUnit(
  client: DatabaseClient,
  auth: AuthContext,
  input: UnitReleaseInput & { unitId?: number; leaseId?: number },
) {
  const { rows } = await client.query<Row>(
    `SELECT l.*, u.property_id, u.id AS unit_id, u.designation, u.code AS unit_code,
            p.name AS property_name, t.name AS tenant_name, t.first_name AS tenant_first_name
     FROM leases l
     JOIN units u ON u.id = l.unit_id
     JOIN properties p ON p.id = u.property_id
     JOIN tenants t ON t.id = l.tenant_id
     WHERE ($1::bigint IS NULL OR l.id = $1)
       AND ($2::bigint IS NULL OR l.unit_id = $2)
       AND ($1::bigint IS NOT NULL OR l.status = 'ACTIF')
     FOR UPDATE OF l, u`,
    [input.leaseId ?? null, input.unitId ?? null],
  );
  const lease = rows[0];
  if (!lease) {
    throw new ApiError(404, 'NOT_FOUND', 'Aucun bail actif à clôturer pour ce logement.');
  }
  if (!withinScope(auth, lease)) {
    throw new ApiError(403, 'FORBIDDEN', 'Ce logement est hors du périmètre autorisé.');
  }
  if (lease.status !== 'ACTIF') {
    throw new ApiError(409, 'LEASE_NOT_ACTIVE', 'Le bail est déjà clôturé.');
  }

  const dateSortie = input.dateSortie || new Date().toISOString().slice(0, 10);
  if (!isIsoDate(dateSortie)) {
    throw new ApiError(400, 'INVALID_DATE', 'La date de sortie est invalide.');
  }
  if (dateSortie < ymd(lease.start_date)) {
    throw new ApiError(400, 'INVALID_DATE_RANGE', 'La date de sortie ne peut pas précéder l’entrée du bail.');
  }
  if (input.loyerDemande !== undefined) {
    assertMoney(input.loyerDemande, 'Le loyer demandé');
  }

  let inspection: Row | undefined;
  if (input.etatDesLieuxSortie) {
    const inspectionDate = input.etatDesLieuxSortie.date || dateSortie;
    if (!isIsoDate(inspectionDate)) {
      throw new ApiError(400, 'INVALID_DATE', 'La date de l’état des lieux de sortie est invalide.');
    }
    const { rows: inspectionRows } = await client.query<Row>(
      `INSERT INTO inspections
       (lease_id, kind, inspected_on, observations, photos, responsible_user_id)
       VALUES ($1, 'SORTIE', $2, $3, $4::jsonb, $5) RETURNING *`,
      [
        lease.id,
        inspectionDate,
        input.etatDesLieuxSortie.observations?.trim() || 'État des lieux de sortie.',
        JSON.stringify(input.etatDesLieuxSortie.photos ?? []),
        auth.userId,
      ],
    );
    inspection = inspectionRows[0];
  }

  let newWork: Row | undefined;
  if (input.travauxRemiseEnEtat && input.travauxRemiseEnEtat.montant > 0) {
    const work = input.travauxRemiseEnEtat;
    assertMoney(work.montant, 'Le montant des travaux', true);
    const workDate = work.date || dateSortie;
    if (!isIsoDate(workDate)) {
      throw new ApiError(400, 'INVALID_DATE', 'La date des travaux de remise en état est invalide.');
    }
    const justifications = (work.justificatifs ?? [])
      .map((item) => item.trim())
      .filter(Boolean);
    const { rows: workRows } = await client.query<Row>(
      `INSERT INTO works
       (unit_id, property_id, description, amount, work_date, status, is_make_good,
        lease_id, owner_approval, justifications)
       VALUES ($1, $2, $3, $4, $5, 'TERMINE', TRUE, $6, $7, $8::jsonb) RETURNING *`,
      [
        lease.unit_id,
        lease.property_id,
        work.description?.trim() || `Travaux de remise en état - ${lease.designation}`,
        work.montant,
        workDate,
        lease.id,
        work.accordProprietaire ?? true,
        JSON.stringify(justifications.length ? justifications : ['État des lieux de sortie']),
      ],
    );
    newWork = workRows[0];
  }

  const { rows: workTotals } = await client.query<{ total: string }>(
    `SELECT COALESCE(SUM(amount), 0)::text AS total FROM works
     WHERE lease_id = $1 AND is_make_good = TRUE AND status = 'TERMINE'`,
    [lease.id],
  );
  const travauxDeduits = Number(workTotals[0]?.total ?? 0);

  const { rows: leaseUpdate } = await client.query<Row>(
    `UPDATE leases SET status = 'TERMINE', end_date = $1 WHERE id = $2 RETURNING *`,
    [dateSortie, lease.id],
  );
  const closedLease = leaseUpdate[0];

  const [exitYear, exitMonth] = dateSortie.split('-').map(Number);
  await client.query(
    `DELETE FROM due_dates
     WHERE lease_id = $1 AND paid_amount = 0
       AND (year > $2 OR (year = $2 AND month > $3))`,
    [lease.id, exitYear, exitMonth],
  );

  const { rows: unitRows } = await client.query<Row>(
    `UPDATE units SET status = 'VACANT', release_date = $1,
       monthly_rent = COALESCE($2, monthly_rent)
     WHERE id = $3 RETURNING *`,
    [dateSortie, input.loyerDemande ?? null, lease.unit_id],
  );
  const releasedUnit = unitRows[0];

  const { rows: depositRows } = await client.query<Row>(
    'SELECT * FROM deposits WHERE lease_id = $1 FOR UPDATE',
    [lease.id],
  );
  let caution: Row | undefined = depositRows[0];
  let montantRestitue = 0;
  if (caution) {
    const cautionVerse = Number(caution.amount_paid ?? 0);
    montantRestitue = Math.max(0, cautionVerse - travauxDeduits);
    const status = travauxDeduits > 0 && montantRestitue < cautionVerse
      ? 'RESTITUEE_PARTIELLEMENT'
      : 'RESTITUEE';
    const { rows: updated } = await client.query<Row>(
      `UPDATE deposits
       SET amount_refunded = $1, refunded_on = $2, work_deductions = $3, status = $4
       WHERE id = $5 RETURNING *`,
      [montantRestitue, dateSortie, travauxDeduits, status, caution.id],
    );
    caution = updated[0];
  } else {
    montantRestitue = Math.max(0, Number(lease.deposit_amount ?? 0) - travauxDeduits);
  }

  const { rows: arrearsRows } = await client.query<Row>(
    `SELECT id, amount - paid_amount AS reste FROM due_dates
     WHERE lease_id = $1 AND paid_amount < amount
     ORDER BY due_date, id`,
    [lease.id],
  );
  const montantImpayes = arrearsRows.reduce(
    (sum, row) => sum + Math.max(0, Number(row.reste ?? 0)),
    0,
  );
  const impayesSortie = {
    existe: arrearsRows.length > 0,
    nombreEcheances: arrearsRows.length,
    montantTotal: montantImpayes,
    echeanceIds: arrearsRows.map((row) => Number(row.id)),
  };
  const alerteImpayes = impayesSortie.existe
    ? `${impayesSortie.nombreEcheances} échéance(s) impayée(s) pour un total de ${formatMoney(montantImpayes)} FCFA subsiste(nt) à la sortie.`
    : undefined;

  const journal = await insertAudit(
    client,
    auth,
    'LIBERATION',
    'leases',
    Number(lease.id),
    `Logement ${lease.designation} (${lease.unit_code}), bail #${lease.id} (${lease.tenant_first_name} ${lease.tenant_name}) clôturé le ${dateSortie}, loyer demandé ${input.loyerDemande ?? lease.agreed_rent}, caution restituée ${montantRestitue}, travaux ${travauxDeduits}${impayesSortie.existe ? `, impayés signalés ${montantImpayes}` : ''}${inspection ? ', état des lieux de sortie enregistré' : ''}.`,
  );

  return {
    bail: serializeLease(closedLease),
    logement: serializeUnit(releasedUnit),
    caution: caution ? serializeDeposit(caution) : undefined,
    montantRestitue,
    travauxDeduits,
    travauxRemiseEnEtat: newWork ? serializeWork(newWork) : undefined,
    impayesSortie,
    alerteImpayes,
    journal: serializeAudit(journal),
  };
}

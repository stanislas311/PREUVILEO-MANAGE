CREATE TABLE IF NOT EXISTS roles (
  id BIGSERIAL PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  protected BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE TABLE IF NOT EXISTS role_permissions (
  role_id BIGINT NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
  module TEXT NOT NULL CHECK (module IN (
    'DASHBOARD', 'PROPRIETAIRES', 'LOGEMENTS', 'LOCATAIRES', 'PAIEMENTS',
    'VERSEMENTS', 'TRAVAUX', 'IMPAYES', 'VACANTS', 'RAPPORTS',
    'ADMINISTRATION', 'PARAMETRES'
  )),
  level TEXT NOT NULL CHECK (level IN ('AUCUN', 'LECTURE', 'MODIFICATION')),
  PRIMARY KEY (role_id, module)
);

CREATE TABLE IF NOT EXISTS users (
  id BIGSERIAL PRIMARY KEY,
  role_id BIGINT NOT NULL REFERENCES roles(id),
  name TEXT NOT NULL,
  first_name TEXT NOT NULL,
  identifier TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  login_failures INTEGER NOT NULL DEFAULT 0 CHECK (login_failures >= 0),
  locked BOOLEAN NOT NULL DEFAULT FALSE,
  must_change_password BOOLEAN NOT NULL DEFAULT FALSE,
  allowed_property_ids BIGINT[] NOT NULL DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_login_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS user_permissions (
  user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  module TEXT NOT NULL,
  level TEXT NOT NULL CHECK (level IN ('AUCUN', 'LECTURE', 'MODIFICATION')),
  PRIMARY KEY (user_id, module)
);

CREATE TABLE IF NOT EXISTS sessions (
  token_hash CHAR(64) PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at TIMESTAMPTZ NOT NULL,
  revoked_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS sessions_user_idx ON sessions(user_id);

CREATE TABLE IF NOT EXISTS property_owners (
  id BIGSERIAL PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  first_name TEXT,
  phone TEXT NOT NULL,
  secondary_phone TEXT,
  address TEXT,
  payment_details TEXT,
  is_ramia_group BOOLEAN NOT NULL DEFAULT FALSE,
  archived BOOLEAN NOT NULL DEFAULT FALSE,
  created_at DATE NOT NULL DEFAULT CURRENT_DATE
);

CREATE TABLE IF NOT EXISTS properties (
  id BIGSERIAL PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  owner_id BIGINT NOT NULL REFERENCES property_owners(id),
  name TEXT NOT NULL,
  address TEXT NOT NULL,
  locality TEXT NOT NULL,
  description TEXT,
  general_condition TEXT,
  notes TEXT,
  archived BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE TABLE IF NOT EXISTS mandates (
  id BIGSERIAL PRIMARY KEY,
  owner_id BIGINT NOT NULL REFERENCES property_owners(id),
  property_id BIGINT NOT NULL UNIQUE REFERENCES properties(id),
  start_date DATE NOT NULL,
  duration_months INTEGER NOT NULL CHECK (duration_months > 0),
  end_date DATE NOT NULL,
  commission_percent INTEGER NOT NULL CHECK (commission_percent BETWEEN 0 AND 100),
  active BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS units (
  id BIGSERIAL PRIMARY KEY,
  code TEXT NOT NULL,
  property_id BIGINT NOT NULL REFERENCES properties(id),
  designation TEXT NOT NULL,
  unit_type TEXT NOT NULL,
  description TEXT,
  monthly_rent BIGINT NOT NULL CHECK (monthly_rent >= 0),
  status TEXT NOT NULL CHECK (status IN ('OCCUPE', 'VACANT', 'EN_TRAVAUX')),
  water_meter TEXT,
  electricity_meter TEXT,
  release_date DATE,
  condition TEXT,
  commission_percent INTEGER CHECK (commission_percent BETWEEN 0 AND 100),
  needs_configuration BOOLEAN NOT NULL DEFAULT FALSE,
  UNIQUE (property_id, code)
);
CREATE INDEX IF NOT EXISTS units_property_idx ON units(property_id);

CREATE TABLE IF NOT EXISTS property_photos (
  id TEXT PRIMARY KEY,
  property_id BIGINT NOT NULL REFERENCES properties(id) ON DELETE CASCADE,
  storage_key TEXT NOT NULL,
  file_name TEXT NOT NULL,
  size_bytes BIGINT NOT NULL CHECK (size_bytes >= 0),
  is_cover BOOLEAN NOT NULL DEFAULT FALSE,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS tenants (
  id BIGSERIAL PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  first_name TEXT NOT NULL,
  phone TEXT NOT NULL,
  secondary_phone TEXT,
  identity_type TEXT NOT NULL CHECK (identity_type IN ('CNI', 'Passeport', 'Attestation')),
  identity_number TEXT NOT NULL,
  identity_expiration DATE,
  identity_issue_date DATE,
  profession TEXT,
  created_at DATE NOT NULL DEFAULT CURRENT_DATE
);

CREATE TABLE IF NOT EXISTS tenant_documents (
  id BIGSERIAL PRIMARY KEY,
  tenant_id BIGINT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  identity_type TEXT NOT NULL CHECK (identity_type IN ('CNI', 'Passeport', 'Attestation')),
  storage_key TEXT NOT NULL,
  file_name TEXT NOT NULL,
  mime_type TEXT NOT NULL CHECK (mime_type IN ('image/jpeg', 'image/png', 'application/pdf')),
  size_bytes BIGINT NOT NULL CHECK (size_bytes > 0),
  uploaded_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS leases (
  id BIGSERIAL PRIMARY KEY,
  tenant_id BIGINT NOT NULL REFERENCES tenants(id),
  unit_id BIGINT NOT NULL REFERENCES units(id),
  start_date DATE NOT NULL,
  end_date DATE,
  agreed_rent BIGINT NOT NULL CHECK (agreed_rent > 0),
  deposit_months INTEGER NOT NULL CHECK (deposit_months >= 0),
  deposit_amount BIGINT NOT NULL CHECK (deposit_amount >= 0),
  advance_months INTEGER NOT NULL CHECK (advance_months >= 0),
  advance_amount BIGINT NOT NULL CHECK (advance_amount >= 0),
  entry_fee BIGINT NOT NULL CHECK (entry_fee >= 0),
  status TEXT NOT NULL CHECK (status IN ('ACTIF', 'TERMINE')),
  created_at DATE NOT NULL DEFAULT CURRENT_DATE
);
CREATE UNIQUE INDEX IF NOT EXISTS one_active_lease_per_unit
  ON leases(unit_id) WHERE status = 'ACTIF';

CREATE TABLE IF NOT EXISTS due_dates (
  id BIGSERIAL PRIMARY KEY,
  lease_id BIGINT NOT NULL REFERENCES leases(id),
  month SMALLINT NOT NULL CHECK (month BETWEEN 1 AND 12),
  year INTEGER NOT NULL,
  amount BIGINT NOT NULL CHECK (amount >= 0),
  due_date DATE NOT NULL,
  paid_amount BIGINT NOT NULL DEFAULT 0 CHECK (paid_amount >= 0),
  status TEXT NOT NULL CHECK (status IN ('A_ECHOIR', 'IMPAYEE', 'PARTIELLE', 'SOLDEE')),
  penalty BIGINT NOT NULL DEFAULT 0 CHECK (penalty >= 0),
  UNIQUE (lease_id, year, month)
);
CREATE INDEX IF NOT EXISTS due_dates_fifo_idx ON due_dates(lease_id, due_date, id);

CREATE TABLE IF NOT EXISTS deposits (
  id BIGSERIAL PRIMARY KEY,
  lease_id BIGINT NOT NULL UNIQUE REFERENCES leases(id),
  amount_paid BIGINT NOT NULL CHECK (amount_paid >= 0),
  amount_refunded BIGINT NOT NULL DEFAULT 0 CHECK (amount_refunded >= 0),
  paid_on DATE NOT NULL,
  refunded_on DATE,
  work_deductions BIGINT NOT NULL DEFAULT 0 CHECK (work_deductions >= 0),
  status TEXT NOT NULL CHECK (status IN ('ACTIVE', 'RESTITUEE', 'RESTITUEE_PARTIELLEMENT'))
);

CREATE TABLE IF NOT EXISTS payments (
  id BIGSERIAL PRIMARY KEY,
  lease_id BIGINT NOT NULL REFERENCES leases(id),
  tenant_id BIGINT NOT NULL REFERENCES tenants(id),
  amount BIGINT NOT NULL CHECK (amount > 0),
  paid_on DATE NOT NULL,
  mode TEXT NOT NULL CHECK (mode IN ('ESPECES', 'MOBILE_MONEY')),
  reference_mm TEXT,
  kind TEXT NOT NULL DEFAULT 'LOYER' CHECK (kind IN ('LOYER', 'AVANCE_ENTREE', 'CAUTION', 'FRAIS_ENTREE')),
  cancelled BOOLEAN NOT NULL DEFAULT FALSE,
  cancellation_reason TEXT,
  cancelled_at TIMESTAMPTZ,
  cancelled_by BIGINT REFERENCES users(id),
  duplicate_confirmed BOOLEAN NOT NULL DEFAULT FALSE,
  created_by BIGINT NOT NULL REFERENCES users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS payments_duplicate_idx ON payments(tenant_id, amount, paid_on) WHERE cancelled = FALSE;

CREATE TABLE IF NOT EXISTS receipts (
  id BIGSERIAL PRIMARY KEY,
  number BIGINT NOT NULL UNIQUE,
  payment_id BIGINT NOT NULL REFERENCES payments(id),
  issued_on DATE NOT NULL,
  tenant_id BIGINT NOT NULL REFERENCES tenants(id),
  unit_id BIGINT NOT NULL REFERENCES units(id),
  owner_id BIGINT NOT NULL REFERENCES property_owners(id),
  covered_period TEXT NOT NULL,
  amount BIGINT NOT NULL CHECK (amount > 0),
  amount_words TEXT NOT NULL,
  reason TEXT,
  advance_amount BIGINT NOT NULL DEFAULT 0 CHECK (advance_amount >= 0),
  balance_amount BIGINT NOT NULL DEFAULT 0 CHECK (balance_amount >= 0),
  mode TEXT NOT NULL CHECK (mode IN ('ESPECES', 'MOBILE_MONEY')),
  reference_mm TEXT,
  remaining_balance BIGINT NOT NULL DEFAULT 0 CHECK (remaining_balance >= 0),
  cancelled BOOLEAN NOT NULL DEFAULT FALSE,
  cancellation_reason TEXT,
  duplicate BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE TABLE IF NOT EXISTS receipt_counter (
  singleton BOOLEAN PRIMARY KEY DEFAULT TRUE CHECK (singleton),
  next_number BIGINT NOT NULL CHECK (next_number > 0)
);

CREATE TABLE IF NOT EXISTS payment_allocations (
  id BIGSERIAL PRIMARY KEY,
  payment_id BIGINT NOT NULL REFERENCES payments(id),
  due_date_id BIGINT NOT NULL REFERENCES due_dates(id),
  amount BIGINT NOT NULL CHECK (amount > 0)
);

CREATE TABLE IF NOT EXISTS rent_advances (
  id BIGSERIAL PRIMARY KEY,
  lease_id BIGINT NOT NULL REFERENCES leases(id),
  tenant_id BIGINT NOT NULL REFERENCES tenants(id),
  payment_id BIGINT NOT NULL REFERENCES payments(id),
  amount BIGINT NOT NULL CHECK (amount > 0),
  created_on DATE NOT NULL
);

CREATE TABLE IF NOT EXISTS entry_fees (
  id BIGSERIAL PRIMARY KEY,
  lease_id BIGINT NOT NULL REFERENCES leases(id),
  payment_id BIGINT UNIQUE REFERENCES payments(id),
  total_amount BIGINT NOT NULL CHECK (total_amount >= 0),
  parts_count SMALLINT NOT NULL CHECK (parts_count IN (2, 3)),
  agent_amount BIGINT NOT NULL CHECK (agent_amount >= 0),
  owner_amount BIGINT NOT NULL CHECK (owner_amount >= 0),
  company_amount BIGINT CHECK (company_amount >= 0),
  settled_on DATE NOT NULL
);

CREATE TABLE IF NOT EXISTS inspections (
  id BIGSERIAL PRIMARY KEY,
  lease_id BIGINT NOT NULL REFERENCES leases(id),
  kind TEXT NOT NULL CHECK (kind IN ('ENTREE', 'SORTIE')),
  inspected_on DATE NOT NULL,
  observations TEXT NOT NULL,
  photos JSONB NOT NULL DEFAULT '[]',
  responsible_user_id BIGINT NOT NULL REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS disbursements (
  id BIGSERIAL PRIMARY KEY,
  owner_id BIGINT NOT NULL REFERENCES property_owners(id),
  property_id BIGINT NOT NULL REFERENCES properties(id),
  month SMALLINT NOT NULL CHECK (month BETWEEN 1 AND 12),
  year INTEGER NOT NULL,
  rent_collected BIGINT NOT NULL CHECK (rent_collected >= 0),
  agency_fee BIGINT NOT NULL CHECK (agency_fee >= 0),
  commission_percent INTEGER NOT NULL CHECK (commission_percent BETWEEN 0 AND 100),
  work_amount BIGINT NOT NULL CHECK (work_amount >= 0),
  amount_to_pay BIGINT NOT NULL CHECK (amount_to_pay >= 0),
  expected_date DATE NOT NULL,
  paid_date DATE,
  payment_mode TEXT CHECK (payment_mode IN ('ESPECES', 'MOBILE_MONEY', 'VIREMENT', 'CHEQUE')),
  reference TEXT,
  status TEXT NOT NULL CHECK (status IN ('A_VERSER', 'VERSE')),
  validated_by BIGINT REFERENCES users(id),
  UNIQUE (owner_id, property_id, year, month)
);

CREATE TABLE IF NOT EXISTS month_closures (
  id BIGSERIAL PRIMARY KEY,
  month SMALLINT NOT NULL CHECK (month BETWEEN 1 AND 12),
  year INTEGER NOT NULL,
  totals JSONB NOT NULL,
  closed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  closed_by BIGINT NOT NULL REFERENCES users(id),
  corrections JSONB NOT NULL DEFAULT '[]',
  UNIQUE (year, month)
);

CREATE TABLE IF NOT EXISTS works (
  id BIGSERIAL PRIMARY KEY,
  unit_id BIGINT NOT NULL REFERENCES units(id),
  property_id BIGINT NOT NULL REFERENCES properties(id),
  nature TEXT,
  description TEXT NOT NULL,
  amount BIGINT NOT NULL CHECK (amount >= 0),
  work_date DATE NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('EN_COURS', 'TERMINE')),
  is_make_good BOOLEAN NOT NULL DEFAULT FALSE,
  lease_id BIGINT REFERENCES leases(id),
  owner_approval BOOLEAN NOT NULL DEFAULT FALSE,
  justifications JSONB NOT NULL DEFAULT '[]'
);

CREATE TABLE IF NOT EXISTS arrears_cases (
  id BIGSERIAL PRIMARY KEY,
  lease_id BIGINT NOT NULL REFERENCES leases(id),
  tenant_id BIGINT NOT NULL REFERENCES tenants(id),
  opened_on DATE NOT NULL,
  amount_due BIGINT NOT NULL CHECK (amount_due >= 0),
  current_stage TEXT NOT NULL CHECK (current_stage IN ('RELANCE', 'SOMMATION', 'MISE_EN_DEMEURE', 'HUISSIER', 'ISSUE')),
  procedure_fees BIGINT NOT NULL DEFAULT 0 CHECK (procedure_fees >= 0),
  issue TEXT CHECK (issue IN ('REGLEMENT', 'EXPULSION_SANS_RECOUVREMENT', 'POURSUITE_EN_JUSTICE')),
  issue_date DATE,
  issue_comment TEXT,
  closed BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE TABLE IF NOT EXISTS arrears_history (
  id BIGSERIAL PRIMARY KEY,
  case_id BIGINT NOT NULL REFERENCES arrears_cases(id),
  stage TEXT NOT NULL CHECK (stage IN ('RELANCE', 'SOMMATION', 'MISE_EN_DEMEURE', 'HUISSIER', 'ISSUE')),
  stage_date DATE NOT NULL,
  document TEXT,
  responsible_user_id BIGINT NOT NULL REFERENCES users(id),
  comment TEXT
);

CREATE TABLE IF NOT EXISTS candidates (
  id BIGSERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  first_name TEXT NOT NULL,
  phone TEXT NOT NULL,
  target_unit_id BIGINT NOT NULL REFERENCES units(id),
  visit_date DATE NOT NULL,
  visit_time TIME NOT NULL,
  contact_channel TEXT NOT NULL CHECK (contact_channel IN ('APPEL', 'WHATSAPP')),
  agent_id BIGINT NOT NULL REFERENCES users(id),
  visit_status TEXT NOT NULL CHECK (visit_status IN ('PLANIFIEE', 'EFFECTUEE', 'ANNULEE', 'ACCEPTEE')),
  converted BOOLEAN NOT NULL DEFAULT FALSE,
  tenant_id BIGINT REFERENCES tenants(id),
  created_by BIGINT NOT NULL REFERENCES users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS visit_payments (
  id BIGSERIAL PRIMARY KEY,
  candidate_id BIGINT NOT NULL UNIQUE REFERENCES candidates(id),
  amount BIGINT NOT NULL CHECK (amount > 0),
  paid_on DATE NOT NULL,
  mode TEXT NOT NULL CHECK (mode IN ('ESPECES', 'MOBILE_MONEY')),
  created_by BIGINT NOT NULL REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS import_batches (
  id TEXT PRIMARY KEY,
  batch_date DATE NOT NULL DEFAULT CURRENT_DATE,
  file_name TEXT NOT NULL,
  rows_imported INTEGER NOT NULL DEFAULT 0,
  anomalies_resolved INTEGER NOT NULL DEFAULT 0,
  created_by BIGINT NOT NULL REFERENCES users(id),
  status TEXT NOT NULL CHECK (status IN ('VALIDE', 'ANNULE_ROLLBACK')),
  created_tenant_ids BIGINT[] NOT NULL DEFAULT '{}',
  created_unit_ids BIGINT[] NOT NULL DEFAULT '{}',
  created_lease_ids BIGINT[] NOT NULL DEFAULT '{}'
);

CREATE TABLE IF NOT EXISTS app_settings (
  singleton BOOLEAN PRIMARY KEY DEFAULT TRUE CHECK (singleton),
  config JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_by BIGINT REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS audit_log (
  id BIGSERIAL PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES users(id),
  user_name TEXT NOT NULL,
  occurred_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  action TEXT NOT NULL,
  entity TEXT NOT NULL,
  entity_id BIGINT NOT NULL,
  details JSONB NOT NULL DEFAULT '{}'
);
CREATE INDEX IF NOT EXISTS audit_log_time_idx ON audit_log(occurred_at DESC, id DESC);

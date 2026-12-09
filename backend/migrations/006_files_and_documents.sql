ALTER TABLE property_photos
  ADD COLUMN IF NOT EXISTS mime_type TEXT;

ALTER TABLE tenant_documents
  ADD COLUMN IF NOT EXISTS side TEXT,
  ADD COLUMN IF NOT EXISTS uploaded_by BIGINT REFERENCES users(id);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'tenant_documents_side_check'
  ) THEN
    ALTER TABLE tenant_documents
      ADD CONSTRAINT tenant_documents_side_check
      CHECK (side IS NULL OR side IN ('RECTO', 'VERSO'));
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS inspection_photos (
  id BIGSERIAL PRIMARY KEY,
  inspection_id BIGINT NOT NULL REFERENCES inspections(id) ON DELETE CASCADE,
  storage_key TEXT NOT NULL UNIQUE,
  file_name TEXT NOT NULL,
  mime_type TEXT NOT NULL CHECK (mime_type IN ('image/jpeg', 'image/png', 'image/webp')),
  size_bytes BIGINT NOT NULL CHECK (size_bytes > 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS inspection_photos_inspection_idx
  ON inspection_photos(inspection_id);

CREATE TABLE IF NOT EXISTS work_documents (
  id BIGSERIAL PRIMARY KEY,
  work_id BIGINT NOT NULL REFERENCES works(id) ON DELETE CASCADE,
  storage_key TEXT NOT NULL UNIQUE,
  file_name TEXT NOT NULL,
  mime_type TEXT NOT NULL CHECK (mime_type IN ('application/pdf', 'image/jpeg', 'image/png')),
  size_bytes BIGINT NOT NULL CHECK (size_bytes > 0),
  uploaded_by BIGINT NOT NULL REFERENCES users(id),
  uploaded_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS work_documents_work_idx ON work_documents(work_id);

CREATE TABLE IF NOT EXISTS documents (
  id BIGSERIAL PRIMARY KEY,
  lease_id BIGINT REFERENCES leases(id) ON DELETE CASCADE,
  mandate_id BIGINT REFERENCES mandates(id) ON DELETE CASCADE,
  property_id BIGINT REFERENCES properties(id) ON DELETE CASCADE,
  owner_id BIGINT REFERENCES property_owners(id) ON DELETE CASCADE,
  tenant_id BIGINT REFERENCES tenants(id) ON DELETE CASCADE,
  category TEXT NOT NULL CHECK (length(btrim(category)) > 0),
  storage_key TEXT NOT NULL UNIQUE,
  file_name TEXT NOT NULL,
  mime_type TEXT NOT NULL CHECK (mime_type IN (
    'application/pdf',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'image/jpeg',
    'image/png'
  )),
  size_bytes BIGINT NOT NULL CHECK (size_bytes > 0),
  version INTEGER NOT NULL DEFAULT 1 CHECK (version > 0),
  previous_version_id BIGINT REFERENCES documents(id) ON DELETE SET NULL,
  uploaded_by BIGINT NOT NULL REFERENCES users(id),
  uploaded_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (num_nonnulls(lease_id, mandate_id, property_id, owner_id, tenant_id) = 1),
  CHECK (previous_version_id IS NULL OR previous_version_id <> id)
);
CREATE INDEX IF NOT EXISTS documents_lease_idx ON documents(lease_id, category, version DESC);
CREATE INDEX IF NOT EXISTS documents_mandate_idx ON documents(mandate_id, category, version DESC);
CREATE INDEX IF NOT EXISTS documents_property_idx ON documents(property_id, category, version DESC);
CREATE INDEX IF NOT EXISTS documents_owner_idx ON documents(owner_id, category, version DESC);
CREATE INDEX IF NOT EXISTS documents_tenant_idx ON documents(tenant_id, category, version DESC);
CREATE INDEX IF NOT EXISTS documents_previous_idx ON documents(previous_version_id);

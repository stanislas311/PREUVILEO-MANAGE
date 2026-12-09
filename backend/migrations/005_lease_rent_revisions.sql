CREATE TABLE IF NOT EXISTS lease_rent_revisions (
  id BIGSERIAL PRIMARY KEY,
  lease_id BIGINT NOT NULL REFERENCES leases(id),
  old_rent BIGINT NOT NULL CHECK (old_rent > 0),
  new_rent BIGINT NOT NULL CHECK (new_rent > 0),
  effective_date DATE NOT NULL CHECK (EXTRACT(DAY FROM effective_date) = 1),
  reason TEXT NOT NULL,
  revised_by BIGINT NOT NULL REFERENCES users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS lease_rent_revisions_lease_idx
  ON lease_rent_revisions(lease_id, effective_date DESC, id DESC);

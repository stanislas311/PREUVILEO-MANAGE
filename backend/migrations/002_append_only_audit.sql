CREATE OR REPLACE FUNCTION prevent_audit_log_mutation()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'audit_log est en ajout seul';
END;
$$;

DROP TRIGGER IF EXISTS audit_log_append_only_update ON audit_log;
CREATE TRIGGER audit_log_append_only_update
BEFORE UPDATE ON audit_log
FOR EACH ROW EXECUTE FUNCTION prevent_audit_log_mutation();

DROP TRIGGER IF EXISTS audit_log_append_only_delete ON audit_log;
CREATE TRIGGER audit_log_append_only_delete
BEFORE DELETE ON audit_log
FOR EACH ROW EXECUTE FUNCTION prevent_audit_log_mutation();

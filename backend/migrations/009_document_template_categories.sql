UPDATE document_templates
SET category = 'Bail rédigé'
WHERE code IN ('BAIL_HABITATION', 'AVENANT_BAIL');

UPDATE document_templates
SET category = 'Courrier'
WHERE code IN ('RELANCE_IMPAYE', 'ATTESTATION_LOYER', 'ATTESTATION_CAUTION');

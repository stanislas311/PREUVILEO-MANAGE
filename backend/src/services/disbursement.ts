import type { DatabaseClient } from '../db/pool.js';

export async function ensureDisbursements(
  client: DatabaseClient,
  year: number,
  month: number,
  allowedPropertyIds: number[] = [],
): Promise<void> {
  await client.query(
    `WITH eligible AS (
       SELECT p.id AS property_id, p.owner_id
       FROM properties p
       JOIN property_owners o ON o.id = p.owner_id
       WHERE p.archived = FALSE
         AND o.is_ramia_group = FALSE
         AND (cardinality($3::bigint[]) = 0 OR p.id = ANY($3::bigint[]))
     ),
     collected AS (
       SELECT u.property_id, COALESCE(SUM(pay.amount), 0)::bigint AS rent
       FROM payments pay
       JOIN leases l ON l.id = pay.lease_id
       JOIN units u ON u.id = l.unit_id
       WHERE pay.kind = 'LOYER' AND pay.cancelled = FALSE
         AND EXTRACT(YEAR FROM pay.paid_on) = $1
         AND EXTRACT(MONTH FROM pay.paid_on) = $2
       GROUP BY u.property_id
     ),
     works AS (
       SELECT property_id, COALESCE(SUM(amount), 0)::bigint AS work
       FROM works
       WHERE status = 'TERMINE'
         AND is_make_good = FALSE
         AND EXTRACT(YEAR FROM work_date) = $1
         AND EXTRACT(MONTH FROM work_date) = $2
       GROUP BY property_id
     ),
     mandate AS (
       SELECT DISTINCT ON (property_id) property_id, commission_percent
       FROM mandates
       WHERE active = TRUE
         AND start_date <= make_date($1::integer, $2::integer, 1)
         AND end_date >= make_date($1::integer, $2::integer, 1)
       ORDER BY property_id, id DESC
     ),
     computed AS (
       SELECT e.owner_id, e.property_id,
         COALESCE(c.rent, 0)::bigint AS rent,
         COALESCE(w.work, 0)::bigint AS work,
         COALESCE(m.commission_percent, 0)::integer AS commission
       FROM eligible e
       LEFT JOIN collected c ON c.property_id = e.property_id
       LEFT JOIN works w ON w.property_id = e.property_id
       LEFT JOIN mandate m ON m.property_id = e.property_id
     )
     INSERT INTO disbursements
       (owner_id, property_id, month, year, rent_collected, agency_fee, commission_percent,
        work_amount, amount_to_pay, expected_date, status)
     SELECT owner_id, property_id, $2::smallint, $1::integer, rent,
       floor(rent * commission / 100.0)::bigint,
       commission,
       work,
       GREATEST(0, rent - floor(rent * commission / 100.0)::bigint - work),
       (make_date($1::integer, $2::integer, 1) + INTERVAL '1 month 14 days')::date,
       'A_VERSER'
     FROM computed
     WHERE rent > 0 OR work > 0
       OR EXISTS (
         SELECT 1 FROM disbursements d
         WHERE d.property_id = computed.property_id AND d.year = $1 AND d.month = $2
       )
     ON CONFLICT (owner_id, property_id, year, month) DO UPDATE SET
       rent_collected = EXCLUDED.rent_collected,
       agency_fee = floor(EXCLUDED.rent_collected * disbursements.commission_percent / 100.0)::bigint,
       work_amount = EXCLUDED.work_amount,
       amount_to_pay = GREATEST(
         0,
         EXCLUDED.rent_collected
           - floor(EXCLUDED.rent_collected * disbursements.commission_percent / 100.0)::bigint
           - EXCLUDED.work_amount
       )
     WHERE disbursements.status = 'A_VERSER'`,
    [year, month, allowedPropertyIds],
  );

  await client.query(
    `DELETE FROM disbursements d
     USING properties p, property_owners o
     WHERE d.property_id = p.id
       AND p.owner_id = o.id
       AND d.year = $1
       AND d.month = $2
       AND d.status = 'A_VERSER'
       AND (o.is_ramia_group = TRUE OR (d.rent_collected = 0 AND d.work_amount = 0))`,
    [year, month],
  );
}

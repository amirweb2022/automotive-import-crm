import "dotenv/config";
import pg from "pg";

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) throw new Error("DATABASE_URL is required for the read-only migration census.");

const client = new pg.Client({ connectionString: databaseUrl, application_name: "shipment-case-migration-census" });
await client.connect();
try {
  await client.query("BEGIN READ ONLY");
  const grouped = await client.query(`
    SELECT m.shipment_case_id AS case_id,
           count(*)::int AS vehicle_count,
           (array_agg(m.vehicle_id ORDER BY m.assigned_at, m.vehicle_id))[1] AS retained_vehicle_id,
           array_agg(m.vehicle_id ORDER BY m.assigned_at, m.vehicle_id) AS vehicle_ids,
           min(m.assigned_at) AS first_assignment_at
    FROM shipment_case_vehicles m
    GROUP BY m.shipment_case_id
    HAVING count(*) > 1
    ORDER BY m.shipment_case_id
  `);
  const multiActive = await client.query(`
    SELECT m.vehicle_id, count(*)::int AS open_case_count,
           array_agg(m.shipment_case_id ORDER BY m.assigned_at, m.shipment_case_id) AS case_ids
    FROM shipment_case_vehicles m
    JOIN shipment_cases s ON s.id = m.shipment_case_id AND s.lifecycle = 'OPEN'
    GROUP BY m.vehicle_id HAVING count(*) > 1 ORDER BY m.vehicle_id
  `);
  const orphaned = await client.query(`
    SELECT s.id AS case_id FROM shipment_cases s
    LEFT JOIN shipment_case_vehicles m ON m.shipment_case_id = s.id
    WHERE m.id IS NULL ORDER BY s.id
  `);
  const financial = await client.query(`
    WITH affected_vehicles AS (
      SELECT DISTINCT m.vehicle_id
      FROM shipment_case_vehicles m
      JOIN (SELECT shipment_case_id FROM shipment_case_vehicles GROUP BY shipment_case_id HAVING count(*) > 1) g
        ON g.shipment_case_id = m.shipment_case_id
    )
    SELECT count(DISTINCT c.id)::int AS vehicle_cost_count,
           count(DISTINCT p.id)::int AS payment_count
    FROM affected_vehicles v
    LEFT JOIN vehicle_costs c ON c.vehicle_id = v.vehicle_id
    LEFT JOIN cost_payments p ON p.vehicle_cost_id = c.id
  `);
  const result = {
    mode: "READ ONLY",
    groupedCaseCount: grouped.rowCount,
    groupedCases: grouped.rows,
    vehiclesWithMultipleOpenCases: multiActive.rows,
    orphanedCases: orphaned.rows,
    financeAttachedToAffectedVehicles: financial.rows[0],
    financialModel: "Vehicle costs and payments are vehicle-owned in the current schema. Review any additional case-linked finance discovered in the deployment schema before approval.",
    approvalRequiredBeforeApply: true,
  };
  console.log(JSON.stringify(result, null, 2));
  await client.query("ROLLBACK");
} finally {
  await client.end();
}

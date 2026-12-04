import { authorizeAdminApi } from "@/lib/auth/api";
import { disabledFeatureResponse } from "@/lib/features";
import { newId, withTransaction } from "@/lib/db";

type Kind = "vehicles" | "customers" | "voyages" | "carriers" | "trips" | "cost-categories";
const blocked = (message: string) =>
  Response.json({ error: { code: "DELETE_RESTRICTED", message } }, { status: 409 });
const configurations: Record<
  Kind,
  { table: string; entity: string; snapshot: string; countSql: string }
> = {
  vehicles: {
    table: "vehicles",
    entity: "vehicle",
    snapshot: `jsonb_build_object('vin', vin, 'manufacturer', manufacturer, 'model', model, 'modelYear', model_year)`,
    countSql: `(SELECT count(*) FROM shipment_cases WHERE vehicle_id = $1) + (SELECT count(*) FROM vehicle_customer_relationships WHERE vehicle_id = $1) + (SELECT count(*) FROM vehicle_costs WHERE vehicle_id = $1) + (SELECT count(*) FROM vehicle_import_rows WHERE vehicle_id = $1)`,
  },
  customers: {
    table: "customers",
    entity: "customer",
    snapshot: `jsonb_build_object('displayName', display_name, 'type', type)`,
    countSql: `(SELECT count(*) FROM vehicle_customer_relationships WHERE customer_id = $1)`,
  },
  voyages: {
    table: "sea_voyages",
    entity: "voyage",
    snapshot: `jsonb_build_object('identifier', identifier, 'vesselName', vessel_name)`,
    countSql: `(SELECT count(*) FROM sea_voyage_case_assignments WHERE voyage_id = $1)`,
  },
  carriers: {
    table: "carriers",
    entity: "carrier",
    snapshot: `jsonb_build_object('identifier', identifier, 'registrationPlate', registration_plate, 'driverName', driver_name)`,
    countSql: `(SELECT count(*) FROM carrier_trips WHERE carrier_id = $1)`,
  },
  trips: {
    table: "carrier_trips",
    entity: "carrierTrip",
    snapshot: `jsonb_build_object('carrierId', carrier_id, 'destination', destination)`,
    countSql: `(SELECT count(*) FROM carrier_trip_case_assignments WHERE trip_id = $1)`,
  },
  "cost-categories": {
    table: "cost_categories",
    entity: "costCategory",
    snapshot: `jsonb_build_object('name', name)`,
    countSql: `(SELECT count(*) FROM vehicle_costs WHERE category_id = $1)`,
  },
};

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ kind: string; id: string }> },
) {
  const auth = await authorizeAdminApi();
  if (auth.response) return auth.response;
  const { kind, id } = await context.params;
  const feature =
    kind === "voyages"
      ? "seaVoyages"
      : kind === "carriers"
        ? "carriers"
        : kind === "trips"
          ? (["landTrips", "carriers"] as const)
          : null;
  if (feature)
    for (const name of Array.isArray(feature) ? feature : [feature]) {
      const response = disabledFeatureResponse(name);
      if (response) return response;
    }
  if (!(kind in configurations) || !/^[A-Za-z0-9_-]{1,40}$/.test(id))
    return Response.json(
      { error: { code: "NOT_FOUND", message: "مورد پیدا نشد." } },
      { status: 404 },
    );
  const config = configurations[kind as Kind];
  try {
    const deleted = await withTransaction(async (client) => {
      const selected = await client.query(
        `SELECT *, ${config.snapshot} AS audit_snapshot FROM ${config.table} WHERE id = $1 FOR UPDATE`,
        [id],
      );
      const row = selected.rows[0];
      if (!row) throw new Error("NOT_FOUND");
      const deps = await client.query<{ count: string }>(
        `SELECT (${config.countSql})::text AS count`,
        [id],
      );
      if (Number(deps.rows[0]?.count ?? 0) > 0) throw new Error("HISTORY");
      await client.query(
        `INSERT INTO record_deletions (id, entity_type, entity_id, actor_id, snapshot) VALUES ($1, $2, $3, $4, $5::jsonb)`,
        [newId(), config.entity, id, auth.employee!.id, JSON.stringify(row.audit_snapshot)],
      );
      const result = await client.query(`DELETE FROM ${config.table} WHERE id = $1 RETURNING id`, [
        id,
      ]);
      return result.rowCount === 1;
    });
    return Response.json({ data: { id, deleted } });
  } catch (error) {
    const reason = error instanceof Error ? error.message : "";
    if (reason === "NOT_FOUND")
      return Response.json(
        { error: { code: "NOT_FOUND", message: "مورد پیدا نشد." } },
        { status: 404 },
      );
    if (
      reason === "HISTORY" ||
      (typeof error === "object" && error !== null && "code" in error && error.code === "23503")
    )
      return blocked("این مورد سابقه یا اطلاعات وابسته دارد و قابل حذف نیست.");
    console.error("Administrative record deletion failed", error);
    return Response.json(
      { error: { code: "DELETE_FAILED", message: "حذف انجام نشد." } },
      { status: 500 },
    );
  }
}

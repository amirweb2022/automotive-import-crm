import type { PoolClient } from "pg";

type LegacyIdentifierTransaction = {
  $queryRaw: (strings: TemplateStringsArray, ...values: unknown[]) => Promise<Array<{ value: string | bigint }>>;
};

export async function nextTransportIdentifier(
  tx: PoolClient | LegacyIdentifierTransaction,
  kind: "voyage" | "carrier" | "customer" | "vehicle" | "shipmentCase" | "carrierTrip" | "clearance" | "cost" | "vesselShipment",
  date = new Date(),
) {
  const year = date.getUTCFullYear();
  const definitions = {
    voyage: { scope: `voyage-${year}`, prefix: `VOY-${year}`, yearly: true },
    carrier: { scope: "carrier", prefix: "CAR", yearly: false },
    customer: { scope: "customer", prefix: "CUS", yearly: false },
    vehicle: { scope: "vehicle", prefix: "VEH", yearly: false },
    shipmentCase: { scope: "shipmentCase", prefix: "SHP", yearly: false },
    carrierTrip: { scope: "carrierTrip", prefix: "TRP", yearly: false },
    clearance: { scope: "clearance", prefix: "CLR", yearly: false },
    cost: { scope: "cost", prefix: "CST", yearly: false },
    vesselShipment: { scope: "vesselShipment", prefix: "VES", yearly: false },
  } as const;
  const definition = definitions[kind];
  const row = "query" in tx
    ? (await tx.query<{ value: string | bigint }>(
      `INSERT INTO identifier_counters (scope, value) VALUES ($1, 1)
       ON CONFLICT (scope) DO UPDATE SET value = identifier_counters.value + 1
       RETURNING value::text AS value`, [definition.scope])).rows[0]
    : (await tx.$queryRaw`INSERT INTO identifier_counters (scope, value) VALUES (${definition.scope}, 1)
       ON CONFLICT (scope) DO UPDATE SET value = identifier_counters.value + 1
       RETURNING value::text AS value`)[0];
  const sequence = String(row.value).padStart(6, "0");
  return definition.yearly ? `${definition.prefix}-${sequence}` : `${definition.prefix}-${sequence}`;
}

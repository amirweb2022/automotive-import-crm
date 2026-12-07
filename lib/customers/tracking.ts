import { query } from "@/lib/db";

export async function getCustomerTracking(token: string) {
  type TrackVehicleJson = { identifier: string; vin: string | null; manufacturer: string | null; model: string | null; modelYear: number | null; shipmentCases: Array<{ identifier: string; status: string; statusHistory: Array<{ occurredAt: string }>; parkingHistory: Array<{ newValue: string | null }> }> };
  const result = await query<{ displayName: string; relationships: Array<{ vehicle: TrackVehicleJson }> }>(
    `SELECT c.display_name AS "displayName",
      COALESCE(jsonb_agg(jsonb_build_object('vehicle', jsonb_build_object(
        'identifier', v.identifier, 'vin', v.vin, 'manufacturer', v.manufacturer, 'model', v.model, 'modelYear', v.model_year,
        'shipmentCases', COALESCE((SELECT jsonb_agg(jsonb_build_object(
          'identifier', sc.identifier, 'status', sc.status,
          'statusHistory', COALESCE((SELECT jsonb_agg(jsonb_build_object('occurredAt', h.occurred_at))
            FROM (SELECT occurred_at FROM shipment_status_history WHERE shipment_case_id = sc.id ORDER BY occurred_at DESC LIMIT 1) h), '[]'::jsonb),
          'parkingHistory', COALESCE((SELECT jsonb_agg(jsonb_build_object('newValue', p.new_value))
            FROM (SELECT new_value FROM shipment_parking_history WHERE shipment_case_id = sc.id ORDER BY occurred_at DESC LIMIT 1) p), '[]'::jsonb)
        )) FROM (SELECT * FROM shipment_cases WHERE vehicle_id = v.id AND lifecycle = 'OPEN' ORDER BY created_at DESC LIMIT 1) sc), '[]'::jsonb)
      ))) FILTER (WHERE r.id IS NOT NULL), '[]'::jsonb) AS relationships
     FROM customers c LEFT JOIN vehicle_customer_relationships r ON r.customer_id = c.id AND r.ended_at IS NULL
     LEFT JOIN vehicles v ON v.id = r.vehicle_id WHERE c.tracking_token = $1
     GROUP BY c.id, c.display_name`, [token]);
  const row = result.rows[0];
  return row ? { ...row, relationships: row.relationships.map(relationship => ({ vehicle: { ...relationship.vehicle,
    shipmentCases: relationship.vehicle.shipmentCases.map(shipment => ({ ...shipment,
      statusHistory: shipment.statusHistory.map(history => ({ occurredAt: new Date(history.occurredAt) })),
    })),
  } })) } : null;
}

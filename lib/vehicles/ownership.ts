import { z } from "zod";
import { newId, withTransaction } from "@/lib/db";
import { dateOnlyText } from "@/lib/date-only";
import { customerInputSchema } from "@/lib/customers/validation";
import { customerService } from "@/lib/customers/service";

export const transferSchema = z.object({
  effectiveAt: dateOnlyText,
  ownerId: z.string().min(1).optional(),
  newOwner: customerInputSchema.optional(),
  notes: z.string().trim().max(1000).nullable().optional(),
}).refine(value => Boolean(value.ownerId) !== Boolean(value.newOwner), { message: "Select an existing owner or enter a new one" });

export async function transferVehicleOwnership(vehicleId: string, actorId: string, input: z.infer<typeof transferSchema>) {
  return withTransaction(async tx => {
    const vehicles = await tx.query<{ id: string }>(`SELECT id FROM vehicles WHERE id = $1 FOR UPDATE`, [vehicleId]);
    if (!vehicles.rowCount) throw Object.assign(new Error("Vehicle not found"), { status: 404 });
    const owner = input.newOwner
      ? await customerService.createWithin(tx, input.newOwner)
      : (await tx.query<{ id: string }>(`SELECT id FROM customers WHERE id=$1`, [input.ownerId!])).rows[0];
    if (!owner) throw Object.assign(new Error("Owner not found"), { status: 404 });
    const latestResult = await tx.query<{ id: string; ownerId: string }>(`SELECT id,owner_id AS "ownerId" FROM vehicle_ownership_history WHERE vehicle_id=$1 ORDER BY effective_at DESC,created_at DESC LIMIT 1`, [vehicleId]);
    const latest = latestResult.rows[0];
    if (latest?.ownerId === owner.id) throw Object.assign(new Error("The selected customer is already the recorded owner"), { status: 409 });
    const result = await tx.query(`INSERT INTO vehicle_ownership_history (id,vehicle_id,owner_id,previous_owner_id,effective_at,registered_by_id,notes) VALUES ($1,$2,$3,$4,$5::date,$6,$7)
      RETURNING id,vehicle_id AS "vehicleId",owner_id AS "ownerId",previous_owner_id AS "previousOwnerId",effective_at AS "effectiveAt",registered_by_id AS "registeredById",notes,created_at AS "createdAt"`,
      [newId(), vehicleId, owner.id, latest?.ownerId ?? null, input.effectiveAt, actorId, input.notes ?? null]);
    return result.rows[0];
  });
}

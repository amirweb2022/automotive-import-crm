import { getCurrentEmployee } from "@/lib/auth";
import { query } from "@/lib/db";
import { costUpdate } from "@/lib/costs/validation";
import { costService } from "@/lib/costs/service";
import { costErrorResponse } from "@/lib/costs/http";
import { dateOnlyResponseValue } from "@/lib/date-only-response";

export async function PATCH(req: Request, { params }: RouteContext<"/api/costs/[id]">) {
  const actor = await getCurrentEmployee();
  if (!actor) return Response.json({ error: { code: "UNAUTHORIZED" } }, { status: 401 });
  try { const { id } = await params; return Response.json({ data: dateOnlyResponseValue(await costService.update(id, costUpdate.parse(await req.json()), actor.id)) }); }
  catch (error) { return costErrorResponse(error); }
}

export async function GET(_: Request, { params }: RouteContext<"/api/costs/[id]">) {
  if (!await getCurrentEmployee()) return Response.json({ error: { code: "UNAUTHORIZED" } }, { status: 401 });
  try {
    const { id } = await params;
    const result = await query(`SELECT h.id, h.vehicle_cost_id AS "vehicleCostId", h.actor_id AS "actorId", jsonb_build_object('fullName',e.full_name) AS actor, h.action, h.reason, h.before_data AS "before", h.after_data AS "after", h.occurred_at AS "occurredAt" FROM cost_history h JOIN employees e ON e.id = h.actor_id JOIN vehicle_costs c ON c.id = h.vehicle_cost_id WHERE c.id = $1 ORDER BY h.occurred_at ASC`, [id]);
    const exists = await query(`SELECT 1 FROM vehicle_costs WHERE id = $1`, [id]);
    if (!exists.rowCount) return Response.json({ error: { code: "NOT_FOUND" } }, { status: 404 });
    return Response.json({ data: dateOnlyResponseValue(result.rows) });
  } catch (error) { return costErrorResponse(error); }
}

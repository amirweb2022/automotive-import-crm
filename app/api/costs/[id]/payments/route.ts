import { getCurrentEmployee } from "@/lib/auth";
import { query } from "@/lib/db";
import { paymentInput } from "@/lib/costs/validation";
import { costService } from "@/lib/costs/service";
import { costErrorResponse } from "@/lib/costs/http";
import { dateOnlyResponseValue } from "@/lib/date-only-response";

export async function POST(req: Request, { params }: RouteContext<"/api/costs/[id]/payments">) {
  const actor = await getCurrentEmployee();
  if (!actor) return Response.json({ error: { code: "UNAUTHORIZED" } }, { status: 401 });
  try { const result = await costService.payment((await params).id, paymentInput.parse(await req.json()), actor.id); return Response.json({ data: dateOnlyResponseValue(result.payment), replayed: result.replayed }, { status: result.replayed ? 200 : 201 }); }
  catch (error) { return costErrorResponse(error); }
}

export async function GET(_: Request, { params }: RouteContext<"/api/costs/[id]/payments">) {
  if (!await getCurrentEmployee()) return Response.json({ error: { code: "UNAUTHORIZED" } }, { status: 401 });
  try {
    const { id } = await params;
    const result = await query(`SELECT p.id, p.vehicle_cost_id AS "vehicleCostId", p.amount, p.paid_at AS "paidAt", p.reference, p.notes, p.idempotency_key AS "idempotencyKey", p.payload_hash AS "payloadHash", p.created_by_id AS "createdById", jsonb_build_object('fullName', e.full_name) AS "createdBy", p.created_at AS "createdAt" FROM cost_payments p JOIN employees e ON e.id = p.created_by_id WHERE p.vehicle_cost_id = $1 ORDER BY p.paid_at ASC`, [id]);
    return Response.json({ data: dateOnlyResponseValue(result.rows) });
  } catch (error) { return costErrorResponse(error); }
}

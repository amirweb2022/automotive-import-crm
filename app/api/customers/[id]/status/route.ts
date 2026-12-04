import { z } from "zod";
import { getCurrentEmployee } from "@/lib/auth";
import { query } from "@/lib/db";
import { transportService } from "@/lib/transport/service";
import { manualStatusTransitionSchema } from "@/lib/transport/validation";

const schema = z.object({ ...manualStatusTransitionSchema.shape, reason: z.string().trim().max(1000).optional() });
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const employee = await getCurrentEmployee();
  if (!employee) return Response.json({ error: { code: "UNAUTHORIZED" } }, { status: 401 });
  const { id } = await params;
  const input = schema.safeParse(await request.json().catch(() => null));
  if (!input.success) return Response.json({ error: { code: "INVALID_INPUT", issues: input.error.issues } }, { status: 400 });
  const customer = await query(`SELECT id FROM customers WHERE id = $1`, [id]);
  if (!customer.rowCount) return Response.json({ error: { code: "NOT_FOUND" } }, { status: 404 });
  const cases = await query<{ id: string }>(`SELECT DISTINCT s.id FROM vehicle_customer_relationships r JOIN shipment_cases s ON s.vehicle_id = r.vehicle_id WHERE r.customer_id = $1 AND r.ended_at IS NULL AND s.lifecycle = 'OPEN'`, [id]);
  const caseIds = cases.rows.map(row => row.id);
  return Response.json({ data: await transportService.setStatusEligible(caseIds, input.data.status, employee.id, input.data.reason) });
}

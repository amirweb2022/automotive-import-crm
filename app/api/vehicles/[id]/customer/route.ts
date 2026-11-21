import { getCurrentEmployee } from "@/lib/auth";
import { customerErrorResponse, unauthorized } from "@/lib/customers/http";
import { customerService } from "@/lib/customers/service";
import { relationshipSchema } from "@/lib/customers/validation";
export async function GET(_request: Request, { params }: RouteContext<"/api/vehicles/[id]/customer">) {
  if (!(await getCurrentEmployee())) return unauthorized();
  try { const { id } = await params; return Response.json({ data: await customerService.history(id) }); } catch (e) { return customerErrorResponse(e); }
}
export async function POST(request: Request, { params }: RouteContext<"/api/vehicles/[id]/customer">) {
  const employee = await getCurrentEmployee(); if (!employee) return unauthorized();
  try { const { id } = await params; const input = relationshipSchema.parse(await request.json()); return Response.json({ data: await customerService.assign(id, input.customerId, employee.id, input.changeReason) }, { status: 201 }); } catch (e) { return customerErrorResponse(e); }
}

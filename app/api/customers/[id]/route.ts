import { getCurrentEmployee } from "@/lib/auth";
import { customerErrorResponse, unauthorized } from "@/lib/customers/http";
import { customerService } from "@/lib/customers/service";
import { customerInputSchema } from "@/lib/customers/validation";
export async function GET(_request: Request, { params }: RouteContext<"/api/customers/[id]">) {
  if (!(await getCurrentEmployee())) return unauthorized();
  try { const { id } = await params; const data = await customerService.get(id); return data ? Response.json({ data }) : Response.json({ error: { code: "NOT_FOUND", message: "مشتری پیدا نشد." } }, { status: 404 }); } catch (e) { return customerErrorResponse(e); }
}
export async function PATCH(request: Request, { params }: RouteContext<"/api/customers/[id]">) {
  if (!(await getCurrentEmployee())) return unauthorized();
  try { const { id } = await params; return Response.json({ data: await customerService.update(id, customerInputSchema.parse(await request.json())) }); } catch (e) { return customerErrorResponse(e); }
}

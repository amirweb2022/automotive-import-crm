import { getCurrentEmployee } from "@/lib/auth";
import { customerErrorResponse, unauthorized } from "@/lib/customers/http";
import { customerService } from "@/lib/customers/service";
import { customerInputSchema, customerSearchSchema } from "@/lib/customers/validation";
export async function GET(request: Request) {
  if (!(await getCurrentEmployee())) return unauthorized();
  try { const p = new URL(request.url).searchParams; const q = customerSearchSchema.parse({ q: p.get("q") ?? "", from: p.get("from") ?? undefined, to: p.get("to") ?? undefined, page: p.get("page") ?? 1, pageSize: p.get("pageSize") ?? 10 }); return Response.json({ data: await customerService.search(q.q, q.page, q.pageSize, q.from, q.to) }); } catch (e) { return customerErrorResponse(e); }
}
export async function POST(request: Request) {
  if (!(await getCurrentEmployee())) return unauthorized();
  try { return Response.json({ data: await customerService.create(customerInputSchema.parse(await request.json())) }, { status: 201 }); } catch (e) { return customerErrorResponse(e); }
}

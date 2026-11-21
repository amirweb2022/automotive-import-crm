import { authorized } from "@/lib/transport/http";
import { clearanceService } from "@/lib/clearance/service";
import { updateClearanceSchema } from "@/lib/clearance/validation";
import { clearanceErrorResponse } from "@/lib/clearance/http";
export async function GET(request: Request, context: { params: Promise<{ id: string }> }) { const auth = await authorized(request); if (auth.response) return auth.response; try { const { id } = await context.params; const data = await clearanceService.get(id); return data ? Response.json({ data }) : Response.json({ error: { code: "NOT_FOUND", message: "فرآیند ترخیص پیدا نشد." } }, { status: 404 }); } catch (e) { return clearanceErrorResponse(e); } }
export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) { const auth = await authorized(request); if (auth.response) return auth.response; try { const { id } = await context.params; return Response.json({ data: await clearanceService.update(id, updateClearanceSchema.parse(await request.json()), auth.employee!.id) }); } catch (e) { return clearanceErrorResponse(e); } }

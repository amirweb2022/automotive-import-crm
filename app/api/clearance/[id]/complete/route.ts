import { authorized } from "@/lib/transport/http";
import { clearanceService } from "@/lib/clearance/service";
import { clearanceErrorResponse } from "@/lib/clearance/http";
export async function POST(request: Request, context: { params: Promise<{ id: string }> }) { const auth = await authorized(request); if (auth.response) return auth.response; try { const { id } = await context.params; return Response.json({ data: await clearanceService.complete(id, auth.employee!.id) }); } catch (e) { return clearanceErrorResponse(e); } }

import { authorized } from "@/lib/transport/http";
import { clearanceService } from "@/lib/clearance/service";
import { updateStepSchema } from "@/lib/clearance/validation";
import { clearanceErrorResponse } from "@/lib/clearance/http";
export async function PATCH(request: Request, context: { params: Promise<{ id: string; stepId: string }> }) { const auth = await authorized(request); if (auth.response) return auth.response; try { const { id, stepId } = await context.params; const x = updateStepSchema.parse(await request.json()); return Response.json({ data: await clearanceService.updateStep(id, stepId, x.action, x.notes, auth.employee!.id) }); } catch (e) { return clearanceErrorResponse(e); } }

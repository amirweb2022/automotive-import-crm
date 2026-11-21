import { authorized } from "@/lib/transport/http";
import { clearanceService } from "@/lib/clearance/service";
import { clearanceListSchema, startClearanceSchema } from "@/lib/clearance/validation";
import { clearanceErrorResponse } from "@/lib/clearance/http";
export async function GET(request: Request) { const auth = await authorized(request); if (auth.response) return auth.response; try { const p = new URL(request.url).searchParams; const x = clearanceListSchema.parse({ q: p.get("q") ?? "", progress: p.get("progress") ?? "all", assignedEmployeeId: p.get("assignedEmployeeId") ?? undefined }); return Response.json({ data: await clearanceService.list(x.q, x.progress, x.assignedEmployeeId) }); } catch (e) { return clearanceErrorResponse(e); } }
export async function POST(request: Request) { const auth = await authorized(request); if (auth.response) return auth.response; try { return Response.json({ data: await clearanceService.start(startClearanceSchema.parse(await request.json()), auth.employee!.id) }, { status: 201 }); } catch (e) { return clearanceErrorResponse(e); } }

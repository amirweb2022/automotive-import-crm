import { getCurrentEmployee } from "@/lib/auth";
import { costInput } from "@/lib/costs/validation";
import { costService } from "@/lib/costs/service";
import { costErrorResponse } from "@/lib/costs/http";
import { dateOnlyJsonResponse } from "@/lib/date-only-response";

export async function GET(_: Request, { params }: RouteContext<"/api/vehicles/[id]/costs">) {
  if (!await getCurrentEmployee()) return Response.json({ error: { code: "UNAUTHORIZED" } }, { status: 401 });
  try { return dateOnlyJsonResponse(await costService.list((await params).id)); } catch (error) { return costErrorResponse(error); }
}

export async function POST(request: Request, { params }: RouteContext<"/api/vehicles/[id]/costs">) {
  const actor = await getCurrentEmployee();
  if (!actor) return Response.json({ error: { code: "UNAUTHORIZED" } }, { status: 401 });
  try {
    const result = await costService.create((await params).id, costInput.parse(await request.json()), actor.id);
    return dateOnlyJsonResponse(result.cost, { status: result.replayed ? 200 : 201 });
  } catch (error) { return costErrorResponse(error); }
}

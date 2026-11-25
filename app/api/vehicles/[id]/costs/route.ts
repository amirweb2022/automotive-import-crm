import { getCurrentEmployee } from "@/lib/auth";
import { costInput } from "@/lib/costs/validation";
import { costService } from "@/lib/costs/service";
import { costErrorResponse } from "@/lib/costs/http";
import { dateOnlyJsonResponse } from "@/lib/date-only-response";
export async function GET(_: Request, { params }: RouteContext<"/api/vehicles/[id]/costs">) { if (!await getCurrentEmployee()) return Response.json({ error: { code: "UNAUTHORIZED" } }, { status: 401 }); try { return dateOnlyJsonResponse(await costService.list((await params).id)); } catch (e) { return costErrorResponse(e); } }
export async function POST(req: Request, { params }: RouteContext<"/api/vehicles/[id]/costs">) { const actor = await getCurrentEmployee(); if (!actor) return Response.json({ error: { code: "UNAUTHORIZED" } }, { status: 401 }); try { return dateOnlyJsonResponse(await costService.create((await params).id, costInput.parse(await req.json()), actor.id), { status: 201 }); } catch (e) { return costErrorResponse(e); } }

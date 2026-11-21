import { authorizeAdminApi } from "@/lib/auth/api";
import { clearanceService } from "@/lib/clearance/service";
import { stepDefinitionSchema } from "@/lib/clearance/validation";
import { clearanceErrorResponse } from "@/lib/clearance/http";
export async function GET() { const auth = await authorizeAdminApi(); if (auth.response) return auth.response; try { return Response.json({ data: await clearanceService.definitions() }); } catch (e) { return clearanceErrorResponse(e); } }
export async function POST(request: Request) { const auth = await authorizeAdminApi(); if (auth.response) return auth.response; try { return Response.json({ data: await clearanceService.createDefinition(stepDefinitionSchema.parse(await request.json())) }, { status: 201 }); } catch (e) { return clearanceErrorResponse(e); } }

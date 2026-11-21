import { Prisma } from "@/generated/prisma/client";
import { authorizeAdminApi } from "@/lib/auth/api";
import { clearanceService, ClearanceError } from "@/lib/clearance/service";
import { stepDefinitionSchema } from "@/lib/clearance/validation";
import { clearanceErrorResponse } from "@/lib/clearance/http";
export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) { const auth = await authorizeAdminApi(); if (auth.response) return auth.response; try { const { id } = await context.params; const data = stepDefinitionSchema.partial().parse(await request.json()); if (!Object.keys(data).length) throw new ClearanceError("VALIDATION_ERROR", "No fields provided", 400); return Response.json({ data: await clearanceService.updateDefinition(id, data) }); } catch (e) { if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2025") return Response.json({ error: { code: "NOT_FOUND", message: "مرحله پیدا نشد." } }, { status: 404 }); return clearanceErrorResponse(e); } }

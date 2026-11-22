import { authorizeAdminApi } from "@/lib/auth/api";
import { financeService } from "@/lib/reports/finance-service";
import { toFinanceQuery } from "@/lib/reports/finance-validation";
import { transportErrorResponse } from "@/lib/transport/http";
export async function GET(request: Request) { const auth = await authorizeAdminApi(); if (auth.response) return auth.response; try { const filters = toFinanceQuery(new URL(request.url).searchParams); const [categories, payments] = await Promise.all([financeService.categories(filters), financeService.payments(filters)]); return Response.json({ data: { categories, payments } }, { headers: { "Cache-Control": "private, no-store" } }); } catch (error) { return transportErrorResponse(error); } }

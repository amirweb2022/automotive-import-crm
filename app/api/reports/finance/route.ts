import { authorizeAdminApi } from "@/lib/auth/api";
import { financeService } from "@/lib/reports/finance-service";
import { toFinanceQuery } from "@/lib/reports/finance-validation";
import { transportErrorResponse } from "@/lib/transport/http";
import { dateOnlyResponseValue } from "@/lib/date-only-response";
export async function GET(request: Request) {
  const auth = await authorizeAdminApi(); if (auth.response) return auth.response;
  try { return Response.json({ data: dateOnlyResponseValue(await financeService.list(toFinanceQuery(new URL(request.url).searchParams))) }, { headers: { "Cache-Control": "private, no-store" } }); }
  catch (error) { return transportErrorResponse(error); }
}

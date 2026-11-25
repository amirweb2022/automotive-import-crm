import { authorized, transportErrorResponse } from "@/lib/transport/http";
import { reportsService } from "@/lib/reports/service";
import { toReportQuery } from "@/lib/reports/validation";
import { dateOnlyResponseValue } from "@/lib/date-only-response";

export async function GET(request: Request) {
  const auth = await authorized(request);
  if (auth.response) return auth.response;
  try {
    const query = toReportQuery(new URL(request.url).searchParams);
    const data = query.report === "overview" ? await reportsService.getOverview(query)
      : query.report === "shipments" ? await reportsService.getShipments(query)
      : query.report === "delays" ? await reportsService.getDelays(query)
      : query.report === "stages" ? await reportsService.getStages(query)
      : query.report === "sea" ? await reportsService.getSea(query)
      : query.report === "land" ? await reportsService.getLand(query)
      : await reportsService.getClearance(query);
    return Response.json({ data: dateOnlyResponseValue(data) }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    return transportErrorResponse(error);
  }
}

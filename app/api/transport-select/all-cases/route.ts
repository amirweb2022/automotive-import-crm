import { authorized, transportErrorResponse } from "@/lib/transport/http";
import { transportService } from "@/lib/transport/service";
import { pageSchema } from "@/lib/transport/validation";

export async function GET(request: Request) {
  const auth = await authorized(request);
  if (auth.response) return auth.response;
  try {
    const params = new URL(request.url).searchParams;
    const query = pageSchema.parse({ q: params.get("q") ?? "", page: params.get("page") ?? 1, pageSize: params.get("pageSize") ?? 10, vesselName:params.get("vesselName")??undefined, partNumber:params.get("partNumber")??undefined });
    return Response.json({ data: await transportService.listCases(query.q, query.page, query.pageSize,{vesselName:query.vesselName,partNumber:query.partNumber}) });
  } catch (error) { return transportErrorResponse(error); }
}

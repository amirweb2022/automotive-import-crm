import { authorized, transportErrorResponse } from "@/lib/transport/http";
import { transportService } from "@/lib/transport/service";
import { pageSchema } from "@/lib/transport/validation";

export async function GET(request: Request) {
  const auth = await authorized(request);
  if (auth.response) return auth.response;
  try {
    const params = new URL(request.url).searchParams;
    const query = pageSchema.parse({ q: params.get("q") ?? "", page: params.get("page") ?? 1, pageSize: params.get("pageSize") ?? 10 });
    return Response.json({ data: await transportService.searchableVehicles(query.q, query.page, query.pageSize) });
  } catch (error) { return transportErrorResponse(error); }
}

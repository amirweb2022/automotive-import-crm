import { transportService } from "@/lib/transport/service";
import { authorizedForFeature, transportErrorResponse } from "@/lib/transport/http";
import { pageSchema, voyageSchema } from "@/lib/transport/validation";
import { dateOnlyJsonResponse } from "@/lib/date-only-response";

export async function GET(request: Request) {
  const auth = await authorizedForFeature(request, "seaVoyages");
  if (auth.response) return auth.response;
  try {
    const params = new URL(request.url).searchParams;
    const query = pageSchema.parse({ q: params.get("q") ?? "", page: params.get("page") ?? 1, pageSize: params.get("pageSize") ?? 10 });
    return dateOnlyJsonResponse(await transportService.listVoyages(query.q, query.page, query.pageSize));
  } catch (error) { return transportErrorResponse(error); }
}

export async function POST(request: Request) {
  const auth = await authorizedForFeature(request, "seaVoyages");
  if (auth.response) return auth.response;
  try {
    const input = voyageSchema.parse(await request.json());
    return dateOnlyJsonResponse(await transportService.createVoyage(input, auth.employee!.id), { status: 201 });
  } catch (error) { return transportErrorResponse(error); }
}

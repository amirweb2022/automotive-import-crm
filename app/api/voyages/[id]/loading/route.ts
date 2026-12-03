import { authorizedForFeature, transportErrorResponse } from "@/lib/transport/http";
import { transportService } from "@/lib/transport/service";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const auth = await authorizedForFeature(request, "seaVoyages");
  if (auth.response) return auth.response;
  try {
    const { id } = await context.params;
    return Response.json({ data: await transportService.recordVoyageLoading(id, auth.employee!.id) });
  } catch (error) {
    return transportErrorResponse(error);
  }
}

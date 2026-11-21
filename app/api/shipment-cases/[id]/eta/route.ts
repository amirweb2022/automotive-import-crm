import { authorized, transportErrorResponse } from "@/lib/transport/http";
import { transportService } from "@/lib/transport/service";
import { etaSchema } from "@/lib/transport/validation";

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  const auth = await authorized(request);
  if (auth.response) return auth.response;
  try {
    const input = etaSchema.parse(await request.json());
    const { id } = await context.params;
    return Response.json({ data: await transportService.reviseEta(id, input.estimatedArrivalAt, auth.employee!.id, input.reason) });
  } catch (error) { return transportErrorResponse(error); }
}

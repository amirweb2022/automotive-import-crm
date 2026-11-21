import { authorized, transportErrorResponse } from "@/lib/transport/http";
import { transportService } from "@/lib/transport/service";
import { responsibilitySchema } from "@/lib/transport/validation";

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  const auth = await authorized(request);
  if (auth.response) return auth.response;
  try {
    const input = responsibilitySchema.parse(await request.json());
    const { id } = await context.params;
    return Response.json({ data: await transportService.updateClearanceResponsibility(id, input.responsibility, auth.employee!.id, input.reason) });
  } catch (error) { return transportErrorResponse(error); }
}

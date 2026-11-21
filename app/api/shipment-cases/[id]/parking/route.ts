import { authorized, transportErrorResponse } from "@/lib/transport/http";
import { transportService } from "@/lib/transport/service";
import { parkingSchema } from "@/lib/transport/validation";

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  const auth = await authorized(request);
  if (auth.response) return auth.response;
  try {
    const input = parkingSchema.parse(await request.json());
    const { id } = await context.params;
    return Response.json({ data: await transportService.reviseParking(id, input.parkingLocation, auth.employee!.id, input.reason) });
  } catch (error) { return transportErrorResponse(error); }
}

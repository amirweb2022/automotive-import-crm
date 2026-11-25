import { authorized, transportErrorResponse } from "@/lib/transport/http";
import { transportService } from "@/lib/transport/service";
import { handoverSchema } from "@/lib/transport/validation";
import { dateOnlyJsonResponse } from "@/lib/date-only-response";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const auth = await authorized(request);
  if (auth.response) return auth.response;
  try {
    const input = handoverSchema.parse(await request.json());
    const { id } = await context.params;
    return dateOnlyJsonResponse(await transportService.recordHandover(id, input, auth.employee!.id), { status: 201 });
  } catch (error) { return transportErrorResponse(error); }
}

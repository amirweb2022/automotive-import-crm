import { z } from "zod";
import { authorized, transportErrorResponse } from "@/lib/transport/http";
import { transportService } from "@/lib/transport/service";

const schema = z.object({ reason: z.string().trim().min(1).max(1000) });

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await authorized(request);
  if (auth.response) return auth.response;
  try {
    const { id } = await params;
    const { reason } = schema.parse(await request.json());
    return Response.json({ data: await transportService.reopenCase(id, auth.employee!.id, reason) });
  } catch (error) {
    return transportErrorResponse(error);
  }
}

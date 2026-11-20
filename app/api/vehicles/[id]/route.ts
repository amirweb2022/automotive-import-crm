import { vehicleService } from "@/lib/vehicles/service";
import { errorResponse } from "@/lib/vehicles/http";

export async function GET(_request: Request, context: RouteContext<"/api/vehicles/[id]">) {
  try {
    const { id } = await context.params;
    if (!/^[a-zA-Z0-9_-]{1,40}$/.test(id)) return Response.json({ error: { code: "INVALID_ID", message: "شناسه خودرو معتبر نیست." } }, { status: 400 });
    const vehicle = await vehicleService.get(id);
    if (!vehicle) return Response.json({ error: { code: "NOT_FOUND", message: "خودرو پیدا نشد." } }, { status: 404 });
    return Response.json({ data: vehicle });
  } catch (error) {
    return errorResponse(error);
  }
}

import { z } from "zod";
import { getCurrentEmployee } from "@/lib/auth";
import { transportService } from "@/lib/transport/service";
import { transportErrorResponse } from "@/lib/transport/http";
import { manualStatusTransitionSchema } from "@/lib/transport/validation";

const schema = z.object({
  ...manualStatusTransitionSchema.shape,
  vehicleIds: z.array(z.string().min(1).max(40)).min(1)
    .refine((ids) => new Set(ids).size === ids.length, "Duplicate vehicles are not allowed"),
  reason: z.string().trim().max(1000).optional(),
});

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const employee = await getCurrentEmployee();
  if (!employee) return Response.json({ error: { code: "UNAUTHORIZED", message: "برای ادامه، دوباره وارد سامانه شوید." } }, { status: 401 });
  const input = schema.safeParse(await request.json().catch(() => null));
  if (!input.success) return Response.json({ error: { code: "INVALID_INPUT", message: "اطلاعات واردشده معتبر نیست.", issues: input.error.issues } }, { status: 400 });
  try {
    const { id } = await params;
    const data = await transportService.setCustomerVehiclesStatus(id, input.data.vehicleIds, input.data.status, employee.id, input.data.reason);
    return Response.json({ data });
  } catch (error) {
    return transportErrorResponse(error);
  }
}

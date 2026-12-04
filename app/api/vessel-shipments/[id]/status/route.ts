import { z } from "zod";
import { getCurrentEmployee } from "@/lib/auth";
import { vesselService, VesselError } from "@/lib/vessels/service";

const inputSchema = z.object({ status: z.enum(["LOADED_ON_VESSEL", "AT_SEA", "ARRIVED_AT_BANDAR_LENGEH"]) });

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const employee = await getCurrentEmployee();
  if (!employee) return Response.json({ error: { code: "UNAUTHORIZED" } }, { status: 401 });
  const { id } = await params;
  const parsed = inputSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: { code: "INVALID_INPUT" } }, { status: 400 });
  try {
    return Response.json({ data: await vesselService.changeStatus(id, parsed.data.status, employee.id) });
  } catch (error) {
    if (error instanceof VesselError) return Response.json({ error: { code: error.code, message: error.message } }, { status: error.status });
    throw error;
  }
}

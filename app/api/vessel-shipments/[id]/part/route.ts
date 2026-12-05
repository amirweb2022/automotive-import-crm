import { getCurrentEmployee } from "@/lib/auth";
import { vesselService, VesselError } from "@/lib/vessels/service";

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const employee = await getCurrentEmployee();
  if (!employee) return Response.json({ error: { code: "UNAUTHORIZED", message: "ورود به سامانه الزامی است." } }, { status: 401 });
  try {
    const { id } = await params;
    const body = await request.json() as { partNumber?: unknown };
    const data = await vesselService.updatePart(id, body.partNumber ?? null, employee.id);
    return Response.json({ data });
  } catch (error) {
    if (error instanceof VesselError) return Response.json({ error: { code: error.code, message: error.code === "NOT_FOUND" ? "محموله پیدا نشد." : error.message } }, { status: error.status });
    return Response.json({ error: { code: "INTERNAL_ERROR", message: "ذخیره پارت انجام نشد. دوباره تلاش کنید." } }, { status: 500 });
  }
}

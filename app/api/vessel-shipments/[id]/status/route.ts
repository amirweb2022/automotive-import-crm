import { z } from "zod";
import { getCurrentEmployee } from "@/lib/auth";
import { vesselService, VesselError } from "@/lib/vessels/service";

const inputSchema = z.object({ status: z.enum(["LOADED_ON_VESSEL", "AT_SEA", "ARRIVED_AT_BANDAR_LENGEH"]) });
const messages: Record<string, string> = {
  NOT_FOUND: "محمولهٔ شناور پیدا نشد.",
  SAME_STATUS: "این محموله پیش‌تر در همین وضعیت ثبت شده است.",
  INVALID_TRANSITION: "تغییر وضعیت درخواستی معتبر نیست.",
  INVALID_CASE_TRANSITION: "وضعیت یک یا چند پروندهٔ بارگیری‌شده با این تغییر سازگار نیست؛ هیچ تغییری ثبت نشد.",
  CONCURRENT_CHANGE: "وضعیت هم‌زمان تغییر کرده است. صفحه را تازه‌سازی و دوباره بررسی کنید.",
};

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const employee = await getCurrentEmployee();
    if (!employee) return Response.json({ error: { code: "UNAUTHORIZED", message: "برای ادامه وارد سامانه شوید." } }, { status: 401 });
    const { id } = await params;
    const parsed = inputSchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return Response.json({ error: { code: "INVALID_INPUT", message: "وضعیت درخواستی معتبر نیست." } }, { status: 400 });
    return Response.json({ data: await vesselService.changeStatus(id, parsed.data.status, employee.id) });
  } catch (error) {
    if (error instanceof VesselError) return Response.json({ error: { code: error.code, message: messages[error.code] ?? "ثبت وضعیت انجام نشد." } }, { status: error.status });
    console.error("Vessel shipment status update failed", error);
    return Response.json({ error: { code: "INTERNAL_ERROR", message: "ثبت وضعیت انجام نشد. لطفاً دوباره تلاش کنید." } }, { status: 500 });
  }
}

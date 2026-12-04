import { z } from "zod";
import { getCurrentEmployee } from "@/lib/auth";
import { cookies } from "next/headers";
import { confirmImport, ImportWorkflowError } from "@/lib/vehicles/excel";
const schema = z.object({ batchId: z.string().min(1), confirmedCollisionRows: z.array(z.number().int().min(2).max(100_000)).max(500).default([]), customerResolutions: z.record(z.string(), z.string().min(1).max(64)).default({}), costEdits: z.record(z.string(), z.object({ recoveryCost: z.string().max(40), shippingCost: z.string().max(40) })).default({}) });
export async function POST(request: Request) {
  const employee = await getCurrentEmployee();
  if (!employee) return Response.json({ error: { code: "UNAUTHORIZED", message: "برای ادامه، دوباره وارد سامانه شوید." } }, { status: 401 });
  const input = schema.safeParse(await request.json().catch(() => null));
  if (!input.success) return Response.json({ error: { code: "INVALID_REQUEST", message: "شناسه پیش‌نمایش معتبر نیست." } }, { status: 400 });
  try {
    const cookieName = `vehicle_import_${input.data.batchId}`;
    const jar = await cookies();
    const token = jar.get(cookieName)?.value ?? null;
    const result = await confirmImport(input.data.batchId, token, employee.id, input.data.confirmedCollisionRows, input.data.customerResolutions, input.data.costEdits);
    if (!result.processing) jar.delete(cookieName);
    return Response.json({ data: result });
  } catch (error) {
    if (error instanceof ImportWorkflowError) {
      const message = error.code === "BATCH_NOT_FOUND" ? "پیش‌نمایش پیدا نشد." : error.code === "INVALID_RESOLUTION" ? "برای نام‌های مشتریِ بدون شماره تماس، انتخاب معتبر لازم است." : "پیش‌نمایش نامعتبر یا منقضی شده است.";
      return Response.json({ error: { code: error.code, message } }, { status: error.status });
    }
    console.error("Vehicle import confirmation failed", error);
    return Response.json({ error: { code: "IMPORT_FAILED", message: "تأیید ورود گروهی با خطا روبه‌رو شد. دوباره تلاش کنید." } }, { status: 500 });
  }
}

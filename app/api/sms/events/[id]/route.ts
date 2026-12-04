import { getCurrentEmployee } from "@/lib/auth";
export async function GET() {
  if (!(await getCurrentEmployee())) return Response.json({ error: { code: "UNAUTHORIZED" } }, { status: 401 });
  return Response.json({ error: { code: "SMS_DISABLED", message: "مدیریت پیامک غیرفعال است." } }, { status: 410 });
}

import { getCurrentEmployee } from "@/lib/auth";
import { createTemplate } from "@/lib/vehicles/excel";
export async function GET() {
  if (!(await getCurrentEmployee())) return Response.json({ error: { code: "UNAUTHORIZED", message: "برای ادامه، دوباره وارد سامانه شوید." } }, { status: 401 });
  const file = await createTemplate();
  return new Response(file, { headers: { "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "Content-Disposition": "attachment; filename=vehicles-template.xlsx", "Cache-Control": "no-store" } });
}

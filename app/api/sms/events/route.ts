import { getCurrentEmployee } from "@/lib/auth";
import { smsService } from "@/lib/sms/service";
export async function GET(request: Request) {
  if (!(await getCurrentEmployee())) return Response.json({ error: { code: "UNAUTHORIZED" } }, { status: 401 });
  try { return Response.json({ data: await smsService.listEvents(Object.fromEntries(new URL(request.url).searchParams)) }); }
  catch (error) { return Response.json({ error: { code: "VALIDATION_ERROR", message: error instanceof Error ? error.message : "Invalid query" } }, { status: 400 }); }
}

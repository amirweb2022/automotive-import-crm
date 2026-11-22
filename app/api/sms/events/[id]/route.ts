import { getCurrentEmployee } from "@/lib/auth";
import { smsService } from "@/lib/sms/service";
export async function GET(_request: Request, { params }: RouteContext<"/api/sms/events/[id]">) {
  if (!(await getCurrentEmployee())) return Response.json({ error: { code: "UNAUTHORIZED" } }, { status: 401 });
  const { id } = await params; const event = await smsService.getEvent(id);
  return event ? Response.json({ data: event }) : Response.json({ error: { code: "NOT_FOUND" } }, { status: 404 });
}

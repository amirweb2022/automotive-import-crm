import { ZodError } from "zod";
import { TransportError } from "./service";

export function transportErrorResponse(error: unknown) {
  if (error instanceof ZodError) return Response.json({ error: { code: "VALIDATION_ERROR", message: "اطلاعات واردشده معتبر نیست.", details: error.flatten().fieldErrors } }, { status: 400 });
  if (error instanceof TransportError) return Response.json({ error: { code: error.code, message: error.message } }, { status: error.status });
  return Response.json({ error: { code: "INTERNAL_ERROR", message: "در پردازش درخواست خطایی رخ داد." } }, { status: 500 });
}

export async function authorized(request: Request) {
  const { getCurrentEmployee } = await import("@/lib/auth");
  const employee = await getCurrentEmployee();
  return employee ? { employee, response: null } : { employee: null, response: Response.json({ error: { code: "UNAUTHORIZED", message: "Authentication required" } }, { status: 401 }) };
}

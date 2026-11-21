import { ZodError } from "zod";
import { CostError } from "./service";
export function costErrorResponse(error: unknown) {
  if (error instanceof ZodError) return Response.json({ error: { code: "VALIDATION_ERROR", message: "اطلاعات واردشده معتبر نیست.", details: error.flatten().fieldErrors } }, { status: 400 });
  if (error instanceof CostError) return Response.json({ error: { code: error.code, message: error.message } }, { status: error.status });
  return Response.json({ error: { code: "INTERNAL_ERROR", message: "در پردازش درخواست خطایی رخ داد." } }, { status: 500 });
}

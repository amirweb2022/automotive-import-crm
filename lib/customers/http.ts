import { ZodError } from "zod";
import { CustomerError } from "./service";
export function customerErrorResponse(error: unknown) {
  if (error instanceof ZodError) return Response.json({ error: { code: "VALIDATION_ERROR", message: "اطلاعات واردشده معتبر نیست.", details: error.flatten().fieldErrors } }, { status: 400 });
  if (error instanceof CustomerError) return Response.json({ error: { code: error.code, message: error.message } }, { status: error.status });
  return Response.json({ error: { code: "INTERNAL_ERROR", message: "در پردازش درخواست خطایی رخ داد." } }, { status: 500 });
}
export function unauthorized() { return Response.json({ error: { code: "UNAUTHORIZED", message: "Authentication required" } }, { status: 401 }); }

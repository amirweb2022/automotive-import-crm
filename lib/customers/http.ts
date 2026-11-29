import { ZodError } from "zod";
import { CustomerError } from "./service";
import { persianErrorMessage, serverErrorResponse } from "@/lib/http/error-message";
export function customerErrorResponse(error: unknown) {
  if (error instanceof ZodError) return Response.json({ error: { code: "VALIDATION_ERROR", message: persianErrorMessage({ code: "VALIDATION_ERROR", status: 400 }), details: error.flatten().fieldErrors } }, { status: 400 });
  if (error instanceof CustomerError) return Response.json({ error: { code: error.code, message: persianErrorMessage({ code: error.code, status: error.status, message: error.message }) } }, { status: error.status });
  return serverErrorResponse(error);
}
export function unauthorized() { return Response.json({ error: { code: "UNAUTHORIZED", message: "برای ادامه، دوباره وارد سامانه شوید." } }, { status: 401 }); }

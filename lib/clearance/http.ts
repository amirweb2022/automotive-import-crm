import { ZodError } from "zod";
import { ClearanceError } from "./service";
import { persianErrorMessage, serverErrorResponse } from "@/lib/http/error-message";
export function clearanceErrorResponse(error: unknown) {
  if (error instanceof ZodError) return Response.json({ error: { code: "VALIDATION_ERROR", message: persianErrorMessage({ code: "VALIDATION_ERROR", status: 400 }), details: error.flatten().fieldErrors } }, { status: 400 });
  if (error instanceof ClearanceError) return Response.json({ error: { code: error.code, message: persianErrorMessage({ code: error.code, status: error.status, message: error.message }) } }, { status: error.status });
  return serverErrorResponse(error);
}

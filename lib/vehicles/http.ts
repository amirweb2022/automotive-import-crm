import { ZodError } from "zod";
import { persianErrorMessage, serverErrorResponse } from "@/lib/http/error-message";

export function errorResponse(error: unknown) {
  if (error instanceof ZodError) {
    return Response.json({ error: { code: "VALIDATION_ERROR", message: persianErrorMessage({ code: "VALIDATION_ERROR", status: 400 }), details: error.flatten().fieldErrors } }, { status: 400 });
  }
  if (typeof error === "object" && error !== null && "code" in error && error.code === "22P02") {
    return Response.json({ error: { code: "INVALID_ID", message: "شناسه خودرو معتبر نیست." } }, { status: 400 });
  }
  return serverErrorResponse(error);
}

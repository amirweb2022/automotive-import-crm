import { Prisma } from "@/generated/prisma/client";
import { ZodError } from "zod";
import { persianErrorMessage, serverErrorResponse } from "@/lib/http/error-message";

export function errorResponse(error: unknown) {
  if (error instanceof ZodError) {
    return Response.json({ error: { code: "VALIDATION_ERROR", message: persianErrorMessage({ code: "VALIDATION_ERROR", status: 400 }), details: error.flatten().fieldErrors } }, { status: 400 });
  }
  if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2023") {
    return Response.json({ error: { code: "INVALID_ID", message: "شناسه خودرو معتبر نیست." } }, { status: 400 });
  }
  return serverErrorResponse(error);
}

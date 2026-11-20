import { Prisma } from "@/generated/prisma/client";
import { ZodError } from "zod";
import { DuplicateVinError } from "./service";

export function errorResponse(error: unknown) {
  if (error instanceof ZodError) {
    return Response.json({ error: { code: "VALIDATION_ERROR", message: "اطلاعات واردشده معتبر نیست.", details: error.flatten().fieldErrors } }, { status: 400 });
  }
  if (error instanceof DuplicateVinError) {
    return Response.json({ error: { code: "DUPLICATE_VIN", message: "خودرویی با این شماره شاسی قبلاً ثبت شده است." } }, { status: 409 });
  }
  if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2023") {
    return Response.json({ error: { code: "INVALID_ID", message: "شناسه خودرو معتبر نیست." } }, { status: 400 });
  }
  return Response.json({ error: { code: "INTERNAL_ERROR", message: "در دریافت اطلاعات خطایی رخ داد." } }, { status: 500 });
}

import { ZodError } from "zod";
import { TransportError } from "./service";
import { persianErrorMessage } from "@/lib/http/error-message";
import { disabledFeatureResponse, type OperationalFeature } from "@/lib/features";

export function transportErrorResponse(error: unknown) {
  if (error instanceof TransportError && ["INVALID_TRANSITION", "COMPANY_CLEARANCE_REQUIRED", "CLEARANCE_INCOMPLETE", "INELIGIBLE_VEHICLE", "CUSTOMER_NOT_FOUND", "EMPTY_SELECTION"].includes(error.code)) {
    const messages: Record<string, string> = {
      INVALID_TRANSITION: "تغییر وضعیت انتخاب‌شده با قواعد پرونده سازگار نیست.",
      COMPANY_CLEARANCE_REQUIRED: "برای این وضعیت، مسئولیت ترخیص شرکت و فرایند ترخیص معتبر لازم است.",
      CLEARANCE_INCOMPLETE: "برای ثبت وضعیت ترخیص‌شده، فرایند ترخیص شرکت باید کامل شده باشد.",
      INELIGIBLE_VEHICLE: "همه خودروهای انتخاب‌شده باید ارتباط فعلی و پرونده باز برای این مشتری داشته باشند.",
      CUSTOMER_NOT_FOUND: "مشتری پیدا نشد.",
      EMPTY_SELECTION: "حداقل یک خودرو را انتخاب کنید.",
    };
    return Response.json({ error: { code: error.code, message: messages[error.code] } }, { status: error.status });
  }
  if (error instanceof ZodError) return Response.json({ error: { code: "VALIDATION_ERROR", message: persianErrorMessage({ code: "VALIDATION_ERROR", status: 400 }), details: error.flatten().fieldErrors } }, { status: 400 });
  if (error instanceof TransportError) return Response.json({ error: { code: error.code, message: transportMessages[error.code] ?? "این عملیات برای پرونده در وضعیت فعلی مجاز نیست." } }, { status: error.status });
  console.error("Unhandled transport API error", error);
  return Response.json({ error: { code: "INTERNAL_ERROR", message: persianErrorMessage({ code: "INTERNAL_ERROR", status: 500 }) } }, { status: 500 });
}

const transportMessages: Record<string, string> = {
  CUSTOMER_NOT_FOUND: "مشتری پیدا نشد.", INELIGIBLE_VEHICLE: "همه خودروهای انتخاب‌شده باید ارتباط فعلی و پرونده باز برای این مشتری داشته باشند.", EMPTY_SELECTION: "حداقل یک خودرو را انتخاب کنید.",
  NOT_FOUND: "پرونده پیدا نشد.", CASE_CLOSED: "پرونده بسته است و قابل ویرایش نیست.", DUPLICATE_CLOSURE: "این پرونده قبلاً بسته شده است.",
  CASE_OPEN: "این پرونده در حال حاضر باز است.", VEHICLE_ALREADY_IN_CASE: "برای این خودرو یک پرونده باز دیگر وجود دارد.",
  NOT_ARRIVED: "ثبت این مورد پس از رسیدن پشت گمرک امکان‌پذیر است.", RESPONSIBILITY_REQUIRED: "ابتدا مسئول ترخیص را مشخص کنید.", HANDOVER_REQUIRED: "ثبت تحویل مدارک برای بستن پرونده لازم است.",
  DUPLICATE_HANDOVER: "تحویل مدارک قبلاً ثبت شده است.", CLEARANCE_INCOMPLETE: "تکمیل ترخیص شرکت و وضعیت ترخیص‌شده لازم است.", CLEARANCE_STARTED: "پس از شروع ترخیص شرکت، مسئولیت را نمی‌توان به مشتری تغییر داد.",
  HANDOVER_EXISTS: "پس از تحویل مدارک، مسئولیت را نمی‌توان به شرکت تغییر داد.", COMPANY_CLEARANCE_REQUIRED: "این عملیات به مسئولیت ترخیص شرکت نیاز دارد.",
};

export async function authorized(request: Request) {
  void request;
  const { getCurrentEmployee } = await import("@/lib/auth");
  const employee = await getCurrentEmployee();
  return employee ? { employee, response: null } : { employee: null, response: Response.json({ error: { code: "UNAUTHORIZED", message: persianErrorMessage({ code: "UNAUTHORIZED", status: 401 }) } }, { status: 401 }) };
}

export async function authorizedForFeature(request: Request, features: OperationalFeature | OperationalFeature[]) {
  const auth = await authorized(request);
  if (auth.response) return auth;
  for (const feature of Array.isArray(features) ? features : [features]) {
    const response = disabledFeatureResponse(feature);
    if (response) return { ...auth, response };
  }
  return auth;
}

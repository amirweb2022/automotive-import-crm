type ErrorInput = { code?: unknown; status?: number; message?: unknown };

const messages: Record<string, string> = {
  UNAUTHORIZED: "برای ادامه، دوباره وارد سامانه شوید.",
  FORBIDDEN: "برای انجام این کار دسترسی ندارید.",
  VALIDATION_ERROR: "اطلاعات واردشده معتبر نیست. موارد مشخص‌شده را بررسی کنید.",
  INVALID_REQUEST: "درخواست معتبر نیست. اطلاعات را بررسی کنید.",
  NOT_FOUND: "مورد درخواستی پیدا نشد.",
  INTERNAL_ERROR: "در پردازش درخواست خطایی رخ داد. دوباره تلاش کنید.",
  NETWORK_ERROR: "اتصال به سامانه برقرار نشد. اتصال اینترنت را بررسی و دوباره تلاش کنید.",
  INELIGIBLE_CASE: "این پرونده شرایط لازم برای شروع ترخیص شرکت را ندارد.",
  DUPLICATE_CLEARANCE: "فرآیند ترخیص این پرونده قبلاً شروع شده است.",
  INVALID_ASSIGNEE: "کارمند انتخاب‌شده فعال نیست.",
  ALREADY_COMPLETED: "این فرآیند تکمیل شده و امکان تغییر آن وجود ندارد.",
  REQUIRED_STEPS_INCOMPLETE: "برای تکمیل ترخیص، همه مراحل الزامی را آغاز و تکمیل کنید.",
  STEP_ALREADY_STARTED: "این مرحله قبلاً آغاز شده است.",
  STEP_NOT_STARTED: "برای تکمیل این مرحله، ابتدا آن را آغاز کنید.",
  STEP_ALREADY_COMPLETED: "این مرحله قبلاً تکمیل شده است.",
  STEP_NOT_FOUND: "مرحله موردنظر پیدا نشد.",
  CASE_CLOSED: "پرونده بسته است و امکان تغییر آن وجود ندارد.",
  DUPLICATE_CLOSURE: "این پرونده قبلاً بسته شده است.",
  NOT_ARRIVED: "ابتدا رسیدن خودرو پشت گمرک را ثبت کنید.",
  RESPONSIBILITY_REQUIRED: "ابتدا مسئولیت ترخیص را مشخص کنید.",
  HANDOVER_REQUIRED: "برای بستن پرونده، تحویل مدارک را ثبت کنید.",
  DUPLICATE_HANDOVER: "تحویل مدارک این پرونده قبلاً ثبت شده است.",
  CLEARANCE_INCOMPLETE: "برای ادامه، تکمیل ترخیص شرکت را ثبت کنید.",
  COMPANY_CLEARANCE_REQUIRED: "این مرحله فقط برای ترخیص با مسئولیت شرکت مجاز است.",
  CLEARANCE_STARTED: "پس از شروع ترخیص شرکت، مسئولیت را نمی‌توان به مشتری تغییر داد.",
  HANDOVER_EXISTS: "پس از تحویل مدارک، مسئولیت ترخیص را نمی‌توان به شرکت تغییر داد.",
  NO_CHANGE: "مقدار انتخاب‌شده با مقدار فعلی یکسان است.",
  EXPORT_LIMIT_EXCEEDED: "تعداد ردیف‌های گزارش از حد مجاز بیشتر است؛ فیلترها را محدود کنید.",
};

export function persianErrorMessage({ code, status, message }: ErrorInput) {
  if (typeof message === "string" && /[\u0600-\u06FF]/.test(message)) return message;
  if (typeof code === "string" && messages[code]) return messages[code];
  if (status === 401) return messages.UNAUTHORIZED;
  if (status === 403) return messages.FORBIDDEN;
  if (status === 400 || status === 422) return messages.VALIDATION_ERROR;
  if (status === 404) return messages.NOT_FOUND;
  if (status === 0) return messages.NETWORK_ERROR;
  if (status && status >= 500) return messages.INTERNAL_ERROR;
  return "انجام درخواست ممکن نشد. اطلاعات را بررسی کنید و دوباره تلاش کنید.";
}

export function userFacingError(payload: unknown, status: number, fallback?: string) {
  const root = payload && typeof payload === "object" ? payload as Record<string, unknown> : {};
  const raw = root.error;
  const error = raw && typeof raw === "object" ? raw as Record<string, unknown> : {};
  const code = error.code ?? root.code;
  const message = error.message ?? (typeof raw === "string" ? raw : undefined);
  const resolved = persianErrorMessage({ code, status, message });
  return resolved || fallback || persianErrorMessage({ status });
}

export function serverErrorResponse(error: unknown, status = 500) {
  console.error("Unhandled API error", error);
  return Response.json({ error: { code: "INTERNAL_ERROR", message: persianErrorMessage({ code: "INTERNAL_ERROR", status }) } }, { status });
}

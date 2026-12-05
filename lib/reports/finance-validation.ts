import { z } from "zod";
import { dateOnlyToDate, dateOnlyText } from "@/lib/date-only";
import { optionalQuery } from "@/lib/optional-fields";
import { normalizeSearchDigits } from "@/lib/vehicles/search";

export const financeQuerySchema = z.object({
  vehicleId: optionalQuery(z.string().trim().min(1).max(128)),
  vin: optionalQuery(z.string().trim().min(1).max(17)),
  q: optionalQuery(z.string().trim().max(160).transform(normalizeSearchDigits)),
  vesselName: optionalQuery(z.string().trim().min(1).max(160)),
  partNumber: optionalQuery(z.string().trim().transform(normalizeSearchDigits).pipe(z.string().regex(/^\d{1,19}$/)).refine(value=>BigInt(value)>0n).transform(value=>BigInt(value).toString())),
  customerId: optionalQuery(z.string().trim().min(1).max(128)),
  categoryId: optionalQuery(z.string().trim().min(1).max(128)),
  currency: optionalQuery(z.string().trim().length(3).transform(value => value.toUpperCase())),
  status: optionalQuery(z.enum(["UNPAID", "PARTIALLY_PAID", "PAID"])),
  from: optionalQuery(dateOnlyText), to: optionalQuery(dateOnlyText),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(25),
}).superRefine((value, context) => {
  if (value.from && value.to) {
    const interval = dateOnlyToDate(value.to).getTime() - dateOnlyToDate(value.from).getTime();
    if (interval < 0) context.addIssue({ code: "custom", path: ["to"], message: "End date cannot precede start date" });
    if (interval > 365 * 86400_000) context.addIssue({ code: "custom", path: ["to"], message: "Date interval cannot exceed 365 days" });
  }
});
export type FinanceQuery = z.infer<typeof financeQuerySchema>;
export const toFinanceQuery = (params: URLSearchParams) => financeQuerySchema.parse(Object.fromEntries(params.entries()));

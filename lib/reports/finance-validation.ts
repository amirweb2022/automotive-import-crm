import { z } from "zod";

const dateValue = z.string().datetime({ offset: true });
export const financeQuerySchema = z.object({
  vehicleId: z.string().trim().min(1).max(128).optional(),
  vin: z.string().trim().min(1).max(17).optional(),
  customerId: z.string().trim().min(1).max(128).optional(),
  categoryId: z.string().trim().min(1).max(128).optional(),
  currency: z.string().trim().length(3).transform(value => value.toUpperCase()).optional(),
  status: z.enum(["UNPAID", "PARTIALLY_PAID", "PAID"]).optional(),
  from: dateValue.optional(), to: dateValue.optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(25),
}).superRefine((value, context) => {
  if (value.from && value.to) {
    const interval = Date.parse(value.to) - Date.parse(value.from);
    if (interval <= 0) context.addIssue({ code: "custom", path: ["to"], message: "End must be after start" });
    if (interval > 365 * 86400_000) context.addIssue({ code: "custom", path: ["to"], message: "Date interval cannot exceed 365 days" });
  }
});
export type FinanceQuery = z.infer<typeof financeQuerySchema>;
export const toFinanceQuery = (params: URLSearchParams) => financeQuerySchema.parse(Object.fromEntries(params.entries()));

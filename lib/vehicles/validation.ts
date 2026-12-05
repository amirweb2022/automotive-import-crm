import { z } from "zod";
import { dateOnly, dateOnlyText } from "@/lib/date-only";
import { optionalNullableDate, optionalQuery, optionalText } from "@/lib/optional-fields";
import { normalizeSearchDigits } from "./search";
import { customerInputSchema } from "@/lib/customers/validation";

export const vehicleInputSchema = z.object({
  chassisSuffix: z.string().trim().transform((value) => value.replace(/[۰-۹٠-٩]/g, (digit) => String("۰۱۲۳۴۵۶۷۸۹٠١٢٣٤٥٦٧٨٩".indexOf(digit) % 10))).pipe(
    z.string().regex(/^\d{6}$/, "شماره شاسی باید دقیقاً شامل ۶ رقم باشد."),
  ),
  manufacturer: optionalText(100, true),
  model: optionalText(100, true),
  modelYear: z.preprocess((value) => value === "" || value === undefined || (typeof value === "number" && Number.isNaN(value)) ? null : value, z.coerce.number().int().min(1886).max(new Date().getFullYear() + 1).nullable()),
  exteriorColor: optionalText(60, true),
  notes: optionalText(5000, true),
});
export const vehicleUpdateSchema = z.object({
  manufacturer: optionalText(100),
  model: optionalText(100),
  modelYear: z.preprocess((value) => value === "" || (typeof value === "number" && Number.isNaN(value)) ? null : value, z.coerce.number().int().min(1886).max(new Date().getFullYear() + 1).nullable().optional()),
  exteriorColor: optionalText(60),
  notes: optionalText(5000),
});

export const vehicleIntakeSchema = vehicleInputSchema.extend({
  customerId: z.string().min(1).max(40).optional().nullable(),
  newCustomer: customerInputSchema.optional(),
  createShipmentCase: z.boolean().default(false),
  estimatedArrivalAt: optionalNullableDate(dateOnly),
  clearanceResponsibility: z.enum(["CUSTOMER", "COMPANY"]).optional().nullable(),
  caseNotes: optionalText(5000),
}).superRefine((value, context) => {
  if (value.customerId && value.newCustomer) context.addIssue({ code: "custom", path: ["newCustomer"], message: "Choose an existing or new customer, not both" });
});

export const vehicleSearchSchema = z.object({
  q: z.string().trim().max(100).transform(normalizeSearchDigits).default(""),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(10),
  from: optionalQuery(dateOnlyText), to: optionalQuery(dateOnlyText),
  vesselName: optionalQuery(z.string().trim().min(1).max(160)),
  partNumber: optionalQuery(z.string().trim().transform(normalizeSearchDigits).pipe(z.string().regex(/^\d{1,19}$/)).refine(value => BigInt(value) > 0n).transform(value => BigInt(value).toString())),
});

export type VehicleInput = z.infer<typeof vehicleInputSchema>;
export type VehicleInputFormData = z.input<typeof vehicleInputSchema>;
export type VehicleIntakeInput = z.infer<typeof vehicleIntakeSchema>;

import { z } from "zod";
import { dateOnlyText } from "@/lib/date-only";

export const vehicleInputSchema = z.object({
  chassisSuffix: z.string().trim().transform((value) => value.replace(/[۰-۹٠-٩]/g, (digit) => String("۰۱۲۳۴۵۶۷۸۹٠١٢٣٤٥٦٧٨٩".indexOf(digit) % 10))).pipe(
    z.string().regex(/^\d{6}$/, "Chassis suffix must contain exactly six digits"),
  ),
  manufacturer: z.union([z.string().trim().max(100), z.null(), z.undefined()]).transform((value) => value || null),
  model: z.union([z.string().trim().max(100), z.null(), z.undefined()]).transform((value) => value || null),
  modelYear: z.preprocess((value) => value === "" || value === undefined || (typeof value === "number" && Number.isNaN(value)) ? null : value, z.coerce.number().int().min(1886).max(new Date().getFullYear() + 1).nullable()),
  exteriorColor: z.preprocess((value) => value === undefined || value === "" ? null : value, z.string().trim().max(60).nullable()).transform((value) => value || null),
  notes: z.preprocess((value) => value === undefined || value === "" ? null : value, z.string().trim().max(5000).nullable()).transform((value) => value || null),
});
export const vehicleUpdateSchema = vehicleInputSchema.omit({ chassisSuffix: true }).partial();

export const vehicleSearchSchema = z.object({
  q: z.string().trim().max(100).default(""),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(10),
  from: dateOnlyText.optional(), to: dateOnlyText.optional(),
});

export type VehicleInput = z.infer<typeof vehicleInputSchema>;
export type VehicleInputFormData = z.input<typeof vehicleInputSchema>;

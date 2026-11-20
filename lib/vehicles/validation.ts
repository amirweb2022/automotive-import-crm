import { z } from "zod";

export const vehicleInputSchema = z.object({
  vin: z.string().trim().transform((value) => value.toUpperCase()).pipe(
    z.string().regex(/^[A-HJ-NPR-Z0-9]{17}$/, "VIN must contain 17 valid characters"),
  ),
  manufacturer: z.string().trim().min(1).max(100),
  model: z.string().trim().min(1).max(100),
  modelYear: z.coerce.number().int().min(1886).max(new Date().getFullYear() + 1),
  exteriorColor: z.string().trim().max(60).optional().transform((value) => value || null),
  notes: z.string().trim().max(5000).optional().transform((value) => value || null),
});

export const vehicleSearchSchema = z.object({
  q: z.string().trim().max(100).default(""),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(10),
});

export type VehicleInput = z.infer<typeof vehicleInputSchema>;

import { z } from "zod";
import { optionalQuery, optionalText } from "@/lib/optional-fields";
import { normalizeSearchDigits } from "@/lib/vehicles/search";

const notes = optionalText(5000);
const optionalEmployeeId = z.preprocess((value) => value === "" ? null : value, z.string().uuid().nullable().optional());
export const startClearanceSchema = z.object({ shipmentCaseId: z.string().min(1).max(40), assignedEmployeeId: optionalEmployeeId, notes });
export const updateClearanceSchema = z.object({ assignedEmployeeId: optionalEmployeeId, notes }).refine((value) => Object.keys(value).length > 0);
export const updateStepSchema = z.object({ action: z.enum(["start", "complete"]), notes: optionalText(5000) });
export const stepDefinitionSchema = z.object({ name: z.string().trim().min(1).max(160), description: optionalText(5000), sortOrder: z.coerce.number().int().min(0).max(10000), isRequired: z.boolean(), isActive: z.boolean() });
export const clearanceListSchema = z.object({ q: z.string().trim().max(100).transform(normalizeSearchDigits).default(""), progress: z.enum(["all", "active", "completed"]).default("all"), assignedEmployeeId: optionalQuery(z.string().uuid()), vesselName:optionalQuery(z.string().trim().min(1).max(160)), partNumber:optionalQuery(z.string().trim().transform(normalizeSearchDigits).pipe(z.string().regex(/^\d{1,19}$/)).refine(value=>BigInt(value)>0n).transform(value=>BigInt(value).toString())) });
export type StartClearanceInput = z.infer<typeof startClearanceSchema>;
export type StepDefinitionInput = z.infer<typeof stepDefinitionSchema>;

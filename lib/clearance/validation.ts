import { z } from "zod";

const notes = z.string().trim().max(5000).optional().transform((value) => value || null);
export const startClearanceSchema = z.object({ shipmentCaseId: z.string().min(1).max(40), assignedEmployeeId: z.string().uuid().nullable().optional(), notes });
export const updateClearanceSchema = z.object({ assignedEmployeeId: z.string().uuid().nullable().optional(), notes }).refine((value) => Object.keys(value).length > 0);
export const updateStepSchema = z.object({ action: z.enum(["start", "complete"]), notes: z.string().trim().max(5000).nullable().optional() });
export const stepDefinitionSchema = z.object({ name: z.string().trim().min(1).max(160), description: z.string().trim().max(5000).nullable().optional(), sortOrder: z.coerce.number().int().min(0).max(10000), isRequired: z.boolean(), isActive: z.boolean() });
export const clearanceListSchema = z.object({ q: z.string().trim().max(100).default(""), progress: z.enum(["all", "active", "completed"]).default("all"), assignedEmployeeId: z.string().uuid().optional() });
export type StartClearanceInput = z.infer<typeof startClearanceSchema>;
export type StepDefinitionInput = z.infer<typeof stepDefinitionSchema>;

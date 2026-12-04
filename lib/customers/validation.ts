import { z } from "zod";
import { dateOnlyText } from "@/lib/date-only";
import { optionalQuery, optionalText } from "@/lib/optional-fields";

const phonePattern = /^\+[1-9]\d{7,14}$/;
export function normalizePhone(value: string) {
  const digits = value.normalize("NFKC").replace(/[\u06F0-\u06F9]/g, (digit) => String(digit.charCodeAt(0) - 0x06f0)).replace(/[\u0660-\u0669]/g, (digit) => String(digit.charCodeAt(0) - 0x0660)).replace(/\D/g, "");
  if (digits.startsWith("0098")) return `+${digits.slice(2)}`;
  if (digits.startsWith("98")) return `+${digits}`;
  if (digits.startsWith("0")) return `+98${digits.slice(1)}`;
  return `+${digits}`;
}
const phone = z.string().trim().min(8).max(40).transform(normalizePhone).refine((value) => phonePattern.test(value), "Invalid phone number");
const optionalPhone = z.preprocess((value) => typeof value === "string" && value.trim() === "" ? null : value, phone.nullable().optional());
const base = { displayName: z.string().trim().min(1).max(200), phone: z.preprocess((value) => typeof value === "string" && value.trim() === "" ? null : value, phone.nullable().optional()), alternatePhone: optionalPhone, nationalId: optionalText(40), notes: optionalText(5000) };
export const customerInputSchema = z.discriminatedUnion("type", [
  z.object({ ...base, type: z.literal("INDIVIDUAL"), registrationNumber: z.never().optional(), contactPerson: z.never().optional() }),
  z.object({ ...base, type: z.literal("COMPANY"), registrationNumber: optionalText(40), contactPerson: optionalText(160) }),
]);
export const customerUpdateSchema = customerInputSchema;
export const customerSearchSchema = z.object({ q: z.string().trim().max(100).default(""), from: optionalQuery(dateOnlyText), to: optionalQuery(dateOnlyText), page: z.coerce.number().int().min(1).default(1), pageSize: z.coerce.number().int().min(1).max(50).default(10) });
export const relationshipSchema = z.object({ customerId: z.string().min(1).max(40), changeReason: optionalText(1000) });
export type CustomerInput = z.infer<typeof customerInputSchema>;

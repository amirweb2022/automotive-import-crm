import { z } from "zod";
import { dateOnly } from "@/lib/date-only";
const positiveDecimal = (v: string) => { const [whole, fraction = ""] = v.split("."); return /[1-9]/.test(whole + fraction); };

const amount = z.string().regex(/^\d{1,16}(\.\d{1,4})?$/).refine(positiveDecimal, "Amount must be positive");
const currency = z.string().regex(/^[A-Z]{3}$/);
export const costInput = z.object({ categoryId: z.string().min(1), description: z.string().trim().min(1).max(500), amount, currency, incurredAt: dateOnly, notes: z.string().max(5000).nullable().optional() });
export const costUpdate = costInput.extend({ reason: z.string().trim().min(1).max(1000) });
export const paymentInput = z.object({ amount, paidAt: dateOnly, reference: z.string().max(160).nullable().optional(), notes: z.string().max(5000).nullable().optional(), idempotencyKey: z.string().min(8).max(100) });
export const categoryInput = z.object({ name: z.string().trim().min(1).max(120), isActive: z.boolean(), sortOrder: z.number().int().min(0).max(10000) });

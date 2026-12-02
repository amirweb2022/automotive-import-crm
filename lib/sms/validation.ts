import { z } from "zod";
import { optionalQuery } from "@/lib/optional-fields";
import { ShipmentStatus } from "@/generated/prisma/client";
import { normalizeSearchDigits } from "@/lib/vehicles/search";
import { shipmentStatusLabels } from "@/lib/transport/presentation";

const allowedVariables = new Set(["customerName", "vehicleIdentifier", "shipmentStatus", "eventDate"]);
export function validateTemplateBody(body: string) {
  const rawStatuses = Object.keys(shipmentStatusLabels).filter(status => new RegExp(`(^|[^A-Z0-9_])${status}($|[^A-Z0-9_])`).test(body));
  if (rawStatuses.length) throw new Error(`Shipment statuses must use Persian labels: ${rawStatuses.join(", ")}`);
  const variables = [...body.matchAll(/{{\s*([^{}\s]+)\s*}}/g)].map(match => match[1]);
  const unknown = variables.filter(variable => !allowedVariables.has(variable));
  if (unknown.length) throw new Error(`Unknown template variables: ${unknown.join(", ")}`);
  if (body.replace(/{{\s*[A-Za-z]+\s*}}/g, "").includes("{{") || body.replace(/{{\s*[A-Za-z]+\s*}}/g, "").includes("}}")) throw new Error("Malformed template variable");
  return body;
}
export const smsTemplateBodySchema = z.string().trim().min(1).max(1000).refine(value => { try { validateTemplateBody(value); return true; } catch { return false; } }, "Invalid template variables");
export const templateInputSchema = z.object({ eventType: z.nativeEnum(ShipmentStatus), name: z.string().trim().min(1).max(160), body: smsTemplateBodySchema, isActive: z.boolean().default(false) });
export const eventQuerySchema = z.object({ q: z.string().trim().max(100).transform(normalizeSearchDigits).default(""), eventType: optionalQuery(z.nativeEnum(ShipmentStatus)), status: optionalQuery(z.enum(["PENDING", "SKIPPED", "FAILED", "SENT"])), page: z.coerce.number().int().min(1).default(1), pageSize: z.coerce.number().int().min(1).max(50).default(20) });

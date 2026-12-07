import { z } from "zod";
import { dateOnlyToDate, dateOnlyText } from "@/lib/date-only";
import { optionalQuery } from "@/lib/optional-fields";
import { normalizeSearchDigits } from "@/lib/vehicles/search";
import { legacyShipmentStatusCodes, shipmentStatusSequence } from "@/lib/transport/status-transition";

export const reportQuerySchema = z.object({
  report: z.enum(["overview", "shipments", "delays", "stages", "sea", "land", "clearance"]).default("overview"),
  from: optionalQuery(dateOnlyText),
  to: optionalQuery(dateOnlyText),
  windowDays: z.coerce.number().int().min(1).max(365).default(30),
  status: optionalQuery(z.string()),
  lifecycle: optionalQuery(z.enum(["OPEN", "CLOSED"])),
  destination: optionalQuery(z.string().trim().min(1).max(120)),
  customerId: optionalQuery(z.string().trim().min(1).max(128)),
  shipmentCaseId: optionalQuery(z.string().trim().min(1).max(128)),
  carrierId: optionalQuery(z.string().trim().min(1).max(128)),
  voyageId: optionalQuery(z.string().trim().min(1).max(128)),
  vesselName: optionalQuery(z.string().trim().min(1).max(160)),
  partNumber: optionalQuery(z.string().trim().transform(normalizeSearchDigits).pipe(z.string().regex(/^\d{1,19}$/)).refine(value => BigInt(value)>0n).transform(value=>BigInt(value).toString())),
  q: optionalQuery(z.string().trim().max(160).transform(normalizeSearchDigits)),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(25),
  cursor: z.string().trim().min(1).max(128).optional(),
  stageCursor: z.string().trim().min(1).max(128).optional(),
  refreshKey: z.coerce.number().int().min(0).default(0),
}).superRefine((value, context) => {
  if (value.status && ![...shipmentStatusSequence, ...legacyShipmentStatusCodes].includes(value.status as typeof shipmentStatusSequence[number] | typeof legacyShipmentStatusCodes[number])) {
    context.addIssue({ code: "custom", path: ["status"], message: "Unknown shipment status" });
  }
  if (value.from && value.to) {
    const from = dateOnlyToDate(value.from).getTime();
    const to = dateOnlyToDate(value.to).getTime();
    if (to < from) context.addIssue({ code: "custom", path: ["to"], message: "The end date cannot precede the start date" });
    if (to - from > 365 * 24 * 60 * 60 * 1000) context.addIssue({ code: "custom", path: ["to"], message: "Date interval cannot exceed 365 days" });
  }
  const voyageReports = ["overview", "shipments", "delays", "stages", "sea"];
  const carrierReports = ["overview", "shipments", "delays", "stages", "land"];
  if (value.voyageId && !voyageReports.includes(value.report)) context.addIssue({ code: "custom", path: ["voyageId"], message: "Voyage filter is not supported for this report" });
  if (value.carrierId && !carrierReports.includes(value.report)) context.addIssue({ code: "custom", path: ["carrierId"], message: "Carrier filter is not supported for this report" });
  if (value.destination && value.report === "clearance") context.addIssue({ code: "custom", path: ["destination"], message: "Destination filter is not supported for clearance reports" });
});

export type ReportQuery = z.infer<typeof reportQuerySchema>;

export function toReportQuery(params: URLSearchParams) {
  return reportQuerySchema.parse(Object.fromEntries(params.entries()));
}

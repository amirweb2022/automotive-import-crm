import { z } from "zod";
import { dateOnlyToDate, dateOnlyText } from "@/lib/date-only";

export const reportQuerySchema = z.object({
  report: z.enum(["overview", "shipments", "delays", "stages", "sea", "land", "clearance"]).default("overview"),
  from: dateOnlyText.optional(),
  to: dateOnlyText.optional(),
  windowDays: z.coerce.number().int().min(1).max(365).default(30),
  status: z.string().optional(),
  lifecycle: z.enum(["OPEN", "CLOSED"]).optional(),
  destination: z.string().trim().min(1).max(120).optional(),
  customerId: z.string().trim().min(1).max(128).optional(),
  carrierId: z.string().uuid().optional(),
  voyageId: z.string().trim().min(1).max(128).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(25),
  cursor: z.string().trim().min(1).max(128).optional(),
  stageCursor: z.string().trim().min(1).max(128).optional(),
  refreshKey: z.coerce.number().int().min(0).default(0),
}).superRefine((value, context) => {
  if (value.status && !["RECEIVED_IN_DUBAI", "LOADED_ON_VESSEL", "AT_SEA", "UNLOADED_AT_LENGEH", "WAITING_FOR_CARRIER", "IN_TRANSIT_TO_DESTINATION", "ARRIVED_BEHIND_FENCE", "IN_CLEARANCE", "CLEARED"].includes(value.status)) {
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
  if (value.from && value.report === "overview") context.addIssue({ code: "custom", path: ["from"], message: "Overview current-state metrics do not support date filtering" });
  if (value.to && value.report === "overview") context.addIssue({ code: "custom", path: ["to"], message: "Overview current-state metrics do not support date filtering" });
});

export type ReportQuery = z.infer<typeof reportQuerySchema>;

export function toReportQuery(params: URLSearchParams) {
  return reportQuerySchema.parse(Object.fromEntries(params.entries()));
}

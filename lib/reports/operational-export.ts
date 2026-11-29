type VehicleMembership = { vehicle?: { vin?: unknown; manufacturer?: unknown; model?: unknown } };
type Row = Record<string, unknown>;
import { transportStatusLabels } from "@/lib/transport/presentation";

function vehicles(row: Row): VehicleMembership[] {
  return Array.isArray(row.vehicles) ? row.vehicles as VehicleMembership[] : [];
}

function vehicleValues(row: Row, field: "vin" | "manufacturer" | "model") {
  return vehicles(row).map(({ vehicle }) => vehicle?.[field]).filter(value => value !== null && value !== undefined && value !== "").join("، ");
}

const dateOnlyCell = (value: unknown) => value instanceof Date ? value.toISOString().slice(0, 10) : typeof value === "string" ? value.slice(0, 10) : value;
const statusLabel = (value: unknown) => typeof value === "string" ? transportStatusLabels[value] ?? value : value;
const responsibilityLabel = (value: unknown) => value === "CUSTOMER" ? "مشتری" : value === "COMPANY" ? "شرکت" : value;
const delayLabel = (value: unknown) => typeof value === "string" ? ({
  "stage-delay": "تأخیر در مرحله",
  "arrival-unconfirmed": "تأیید نشدن ورود پس از زمان تخمینی",
  "clearance-delay": "تأخیر در ترخیص",
  "clearance-duration-unavailable": "مدت ترخیص نامشخص",
}[value] ?? value) : value;

export const operationalColumns: Record<string, { headers: string[]; values: (item: Row) => unknown[] }> = {
  shipments: { headers: ["شماره پرونده", "شماره‌های شاسی", "سازندگان", "مدل‌ها", "وضعیت فعلی", "چرخه پرونده", "تاریخ ETA", "آخرین تغییر"], values: x => [x.id, vehicleValues(x, "vin"), vehicleValues(x, "manufacturer"), vehicleValues(x, "model"), x.status, x.lifecycle, dateOnlyCell(x.estimatedArrivalAt), x.updatedAt] },
  sea: { headers: ["شناسه سفر", "کشتی", "بندر مقصد", "زمان حرکت (واقعی/برنامه‌ای)", "زمان ورود (واقعی/تخمینی)", "تعداد خودرو"], values: x => [x.identifier, x.vesselName, x.destinationPort, dateOnlyCell(x.actualDepartureAt ?? x.estimatedDepartureAt), dateOnlyCell(x.actualArrivalAt ?? x.estimatedArrivalAt), x.vehicleCount] },
  land: { headers: ["شناسه حامل", "پلاک", "راننده", "مبدأ", "مقصد", "زمان حرکت (واقعی/برنامه‌ای)", "زمان ورود (واقعی/تخمینی)", "تعداد خودرو"], values: x => [nested(x, "carrier", "identifier"), nested(x, "carrier", "registrationPlate"), nested(x, "carrier", "driverName"), x.origin, x.destination, dateOnlyCell(x.actualDepartureAt ?? x.plannedDepartureAt), dateOnlyCell(x.actualArrivalAt ?? x.estimatedArrivalAt), x.vehicleCount] },
  clearance: { headers: ["شماره پرونده", "شماره‌های شاسی", "وضعیت", "مسئولیت ترخیص", "زمان شروع ترخیص"], values: x => [x.id, vehicleValues(x, "vin"), statusLabel(x.status), responsibilityLabel(x.clearanceResponsibility), nested(x, "clearance", "startedAt")] },
  delays: { headers: ["شماره پرونده", "شماره‌های شاسی", "وضعیت", "نوع هشدار"], values: x => [x.shipmentCaseId, vehicleValues(x, "vin"), statusLabel(x.status), delayLabel(x.type)] },
  stages: { headers: ["شماره پرونده", "وضعیت", "مدت (میلی‌ثانیه)"], values: x => [x.shipmentCaseId, statusLabel(x.status), x.durationMs] },
  overview: { headers: ["شماره پرونده", "وضعیت", "تاریخ تخمینی", "تأیید ورود"], values: x => [x.shipmentCaseId, statusLabel(x.status), dateOnlyCell(x.eta), x.arrivalConfirmedAt] },
};

function nested(row: Row, key: string, field: string) {
  const value = row[key];
  return value && typeof value === "object" ? (value as Row)[field] : undefined;
}

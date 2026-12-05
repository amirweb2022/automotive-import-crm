import { transportStatusLabels } from "@/lib/transport/presentation";
import { formatPart } from "@/lib/vessels/part";

type Row = Record<string, unknown>;
function nested(row: Row, key: string, field: string) {
  const value = row[key];
  return value && typeof value === "object" ? (value as Row)[field] : undefined;
}
function vehicleValues(row: Row, field: "vin" | "manufacturer" | "model") {
  return nested(row, "vehicle", field) ?? "";
}
function vesselValues(row: Row): unknown[] {
  const vehicle = row.vehicle && typeof row.vehicle === "object" ? row.vehicle as Row : {};
  return [vehicle.vesselName ?? "تعیین نشده", formatPart(typeof vehicle.partNumber === "string" ? vehicle.partNumber : null)];
}
const dateOnlyCell = (value: unknown) => value instanceof Date ? value.toISOString().slice(0, 10) : typeof value === "string" ? value.slice(0, 10) : value;
const statusLabel = (value: unknown) => typeof value === "string" ? transportStatusLabels[value] ?? value : value;
const responsibilityLabel = (value: unknown) => value === "CUSTOMER" ? "مشتری" : value === "COMPANY" ? "شرکت" : value;
const delayLabel = (value: unknown) => typeof value === "string" ? ({ "stage-delay": "تأخیر در مرحله", "arrival-unconfirmed": "تأیید نشدن ورود پس از زمان تخمینی", "clearance-delay": "تأخیر در ترخیص", "clearance-duration-unavailable": "مدت ترخیص نامشخص" }[value] ?? value) : value;

export const operationalColumns: Record<string, { headers: string[]; values: (item: Row) => unknown[] }> = {
  shipments: { headers: ["شناسه پرونده", "شناسه خودرو", "شماره شاسی", "نام کشتی", "پارت", "سازنده", "مدل", "وضعیت فعلی", "چرخه پرونده", "تاریخ ETA", "آخرین تغییر"], values: x => [x.identifier, nested(x, "vehicle", "identifier"), vehicleValues(x, "vin"), ...vesselValues(x), vehicleValues(x, "manufacturer"), vehicleValues(x, "model"), statusLabel(x.status), statusLabel(x.lifecycle), dateOnlyCell(x.estimatedArrivalAt), x.updatedAt] },
  sea: { headers: ["شناسه سفر", "کشتی", "بندر مقصد", "زمان حرکت (واقعی/برنامه‌ای)", "زمان ورود (واقعی/تخمینی)", "تعداد خودرو"], values: x => [x.identifier, x.vesselName, x.destinationPort, dateOnlyCell(x.actualDepartureAt ?? x.estimatedDepartureAt), dateOnlyCell(x.actualArrivalAt ?? x.estimatedArrivalAt), x.vehicleCount] },
  land: { headers: ["شناسه حامل", "پلاک", "راننده", "مبدأ", "مقصد", "زمان حرکت (واقعی/برنامه‌ای)", "زمان ورود (واقعی/تخمینی)", "تعداد خودرو"], values: x => [nested(x, "carrier", "identifier"), nested(x, "carrier", "registrationPlate"), nested(x, "carrier", "driverName"), x.origin, x.destination, dateOnlyCell(x.actualDepartureAt ?? x.plannedDepartureAt), dateOnlyCell(x.actualArrivalAt ?? x.estimatedArrivalAt), x.vehicleCount] },
  clearance: { headers: ["شناسه پرونده", "شناسه ترخیص", "شناسه خودرو", "شماره شاسی", "نام کشتی", "پارت", "وضعیت", "مسئولیت ترخیص", "زمان شروع ترخیص"], values: x => [nested(x, "shipmentCase", "identifier") ?? x.identifier, nested(x, "clearance", "identifier") ?? nested(x, "process", "identifier"), nested(x, "vehicle", "identifier"), vehicleValues(x, "vin"), ...vesselValues(x), statusLabel(x.status), responsibilityLabel(x.clearanceResponsibility), nested(x, "clearance", "startedAt") ?? nested(x, "process", "startedAt")] },
  delays: { headers: ["شناسه پرونده", "شناسه خودرو", "شماره شاسی", "نام کشتی", "پارت", "وضعیت", "نوع هشدار"], values: x => [x.shipmentCaseIdentifier, nested(x, "vehicle", "identifier"), vehicleValues(x, "vin"), ...vesselValues(x), statusLabel(x.status), delayLabel(x.type)] },
  stages: { headers: ["شناسه پرونده", "وضعیت", "مدت (میلی‌ثانیه)"], values: x => [x.shipmentCaseIdentifier, statusLabel(x.status), x.durationMs] },
  overview: { headers: ["شناسه پرونده", "وضعیت", "تاریخ تخمینی", "تأیید ورود"], values: x => [x.shipmentCaseId, statusLabel(x.status), dateOnlyCell(x.eta), x.arrivalConfirmedAt] },
};

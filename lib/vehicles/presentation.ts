export function formatManufacturingYear(year: number | null | undefined): string {
  return year == null ? "ثبت نشده" : String(year);
}

const statusLabels: Record<string, string> = {
  RECEIVED_IN_DUBAI: "دریافت‌شده در دبی",
  LOADED_ON_VESSEL: "بارگیری روی شناور",
  AT_SEA: "در مسیر دریایی",
  UNLOADED_AT_LENGEH: "تخلیه‌شده در بندر لنگه",
  WAITING_FOR_CARRIER: "در انتظار حمل زمینی",
  IN_TRANSIT_TO_DESTINATION: "در مسیر مقصد",
  ARRIVED_BEHIND_FENCE: "رسیده پشت گمرک",
  IN_CLEARANCE: "در حال ترخیص",
  CLEARED: "ترخیص‌شده",
};

export function vehicleStatusLabel(status: string): string {
  return statusLabels[status] ?? "وضعیت نامشخص";
}

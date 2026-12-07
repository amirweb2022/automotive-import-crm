export const shipmentStatusLabels: Record<string, string> = {
  RECEIVED_IN_DUBAI: "دریافت‌شده در دبی",
  LOADED_ON_VESSEL: "بارگیری روی شناور",
  AT_SEA: "در مسیر دریایی",
  QUEUED_FOR_UNLOADING: "در صف تخلیه از کشتی",
  UNLOADED_AT_LENGEH: "تخلیه‌شده در بندر لنگه",
  READY_FOR_LOADING_AT_LENGEH: "آماده بارگیری از بندر لنگه",
  WAITING_FOR_CARRIER: "در انتظار حمل زمینی",
  IN_TRANSIT_TO_DESTINATION: "در مسیر مقصد به مناطق آزاد",
  ARRIVED_BEHIND_FENCE: "رسیده پشت فنس",
  IN_CLEARANCE: "در حال ترخیص",
  CLEARED: "ترخیص‌شده",
};

export const transportStatusLabels: Record<string, string> = {
  ...shipmentStatusLabels,
  OPEN: "باز",
  CLOSED: "بسته",
};

export function shipmentStatusLabel(status: string): string {
  return shipmentStatusLabels[status] ?? "وضعیت نامشخص";
}

export const destinationLabels: Record<string, string> = {
  Jolfa: "جلفا",
  Amirabad: "امیرآباد",
  "Bandar Anzali": "بندر انزلی",
  Khorramshahr: "خرمشهر",
  Kish: "کیش",
  Qeshm: "قشم",
};

const portLabels: Record<string, string> = {
  Dubai: "دبی",
  "Bandar Lengeh": "بندر لنگه",
};

export function destinationLabel(value: string | null | undefined): string {
  if (!value) return "—";
  return destinationLabels[value] ?? value;
}

export function portLabel(value: string | null | undefined): string {
  if (!value) return "—";
  return portLabels[value] ?? value;
}

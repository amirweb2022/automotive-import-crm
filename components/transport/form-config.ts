export type FormKind = "cases" | "voyages" | "carriers" | "trips";
export type FormConfig = { title: string; endpoint: string; fields: readonly (readonly [string, string, string?])[] };
export const transportFormConfig: Record<FormKind, FormConfig> = {
  cases: { title: "ایجاد پرونده حمل", endpoint: "/api/shipment-cases", fields: [["vehicleIds", "خودروها", "vehicle-multi-selector"], ["estimatedArrivalAt", "تاریخ تخمینی رسیدن", "date-only"], ["clearanceResponsibility", "مسئول ترخیص (اختیاری)", "responsibility"], ["notes", "توضیحات", "textarea"]] },
  voyages: { title: "ایجاد سفر دریایی", endpoint: "/api/voyages", fields: [["vesselName", "نام شناور"], ["estimatedDepartureAt", "تاریخ تخمینی حرکت", "date-only"], ["estimatedArrivalAt", "تاریخ تخمینی رسیدن", "date-only"], ["shipmentCaseIds", "انتخاب پرونده‌های واجد شرایط (اختیاری)", "case-multi-selector-optional"], ["notes", "توضیحات", "textarea"]] },
  carriers: { title: "ایجاد خودروبر", endpoint: "/api/carriers", fields: [["registrationPlate", "شماره پلاک"], ["driverName", "نام راننده"], ["driverPhone", "شماره تماس راننده"], ["capacity", "ظرفیت خودروبر", "number"], ["notes", "توضیحات", "textarea"]] },
  trips: { title: "ایجاد سفر زمینی", endpoint: "/api/carrier-trips", fields: [["carrierId", "خودروبر", "carrier-selector"], ["destination", "مقصد", "select"], ["shipmentCaseIds", "خودروهای آماده حمل", "case-multi-selector"], ["plannedDepartureAt", "تاریخ برنامه‌ریزی‌شده حرکت", "date-only"], ["estimatedArrivalAt", "تاریخ تخمینی رسیدن", "date-only"], ["notes", "توضیحات", "textarea"]] },
};

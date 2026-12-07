import { describe, expect, it } from "vitest";
import { destinationLabel, portLabel, transportStatusLabels } from "@/lib/transport/presentation";
import { isVoyageData } from "./transport-details";

describe("transport detail entity guards", () => {
  it("does not route shipment cases into vessel milestone controls", () => {
    expect(isVoyageData({ identifier: "CASE-1", vesselName: "Ramesh", transportLegs: [], statusHistory: [] })).toBe(false);
  });

  it("recognizes vessel details independently of missing or null assignment collections", () => {
    const vessel = { identifier: "VOY-1", vesselName: "Ramesh", actualDepartureAt: null, actualArrivalAt: null };
    expect(isVoyageData({ ...vessel, assignments: [] })).toBe(true);
    expect(isVoyageData({ ...vessel, assignments: null })).toBe(true);
    expect(isVoyageData(vessel)).toBe(true);
  });
});

describe("transport status labels", () => {
  it("presents every operational and lifecycle status in Persian", () => {
    expect(transportStatusLabels).toEqual({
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
      OPEN: "باز",
      CLOSED: "بسته",
    });
  });
});

describe("transport location labels", () => {
  it("translates known stored codes while preserving their submitted values", () => {
    expect(destinationLabel("Bandar Anzali")).toBe("بندر انزلی");
    expect(destinationLabel("Qeshm")).toBe("قشم");
    expect(destinationLabel("Unlisted destination")).toBe("Unlisted destination");
    expect(portLabel("Bandar Lengeh")).toBe("بندر لنگه");
    expect(portLabel("Dubai")).toBe("دبی");
  });
});

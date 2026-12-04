import { afterEach, describe, expect, it, vi } from "vitest";
import { isFeatureEnabled, operationalFeatures } from "./features";

describe("operational feature flags", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("keeps each transport module disabled by default", () => {
    vi.stubEnv("NEXT_PUBLIC_FEATURE_SEA_VOYAGES", "");
    vi.stubEnv("NEXT_PUBLIC_FEATURE_LAND_TRIPS", "");
    vi.stubEnv("NEXT_PUBLIC_FEATURE_CARRIERS", "");

    expect(operationalFeatures).toEqual(["seaVoyages", "landTrips", "carriers"]);
    expect(operationalFeatures.every(feature => !isFeatureEnabled(feature))).toBe(true);
  });

  it("keeps legacy voyages disabled while allowing other modules to be toggled", () => {
    vi.stubEnv("NEXT_PUBLIC_FEATURE_SEA_VOYAGES", "true");
    vi.stubEnv("NEXT_PUBLIC_FEATURE_LAND_TRIPS", "false");
    vi.stubEnv("NEXT_PUBLIC_FEATURE_CARRIERS", "true");

    expect(isFeatureEnabled("seaVoyages")).toBe(false);
    expect(isFeatureEnabled("landTrips")).toBe(false);
    expect(isFeatureEnabled("carriers")).toBe(true);
  });
});

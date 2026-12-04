export const operationalFeatures = ["seaVoyages", "landTrips", "carriers"] as const;
export type OperationalFeature = (typeof operationalFeatures)[number];

export function isFeatureEnabled(feature: OperationalFeature): boolean {
  // VesselShipment is the current sea-transport workflow. The legacy voyage module
  // remains available for historical relations but must never accept new requests.
  if (feature === "seaVoyages") return false;
  const enabled: Record<OperationalFeature, string | undefined> = {
    seaVoyages: process.env.NEXT_PUBLIC_FEATURE_SEA_VOYAGES,
    landTrips: process.env.NEXT_PUBLIC_FEATURE_LAND_TRIPS,
    carriers: process.env.NEXT_PUBLIC_FEATURE_CARRIERS,
  };
  return enabled[feature] === "true";
}

export function disabledFeatureResponse(feature: OperationalFeature): Response | null {
  if (isFeatureEnabled(feature)) return null;
  return Response.json({ error: { code: "FEATURE_DISABLED", message: "این بخش موقتاً غیرفعال است." } }, { status: 404 });
}


import { notFound } from "next/navigation";
import { isFeatureEnabled, type OperationalFeature } from "@/lib/features";

export function requireFeature(feature: OperationalFeature): void {
  if (!isFeatureEnabled(feature)) notFound();
}

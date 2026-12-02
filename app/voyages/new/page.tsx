import { CreateForm } from "@/components/transport/entity-pages";
import { transportService } from "@/lib/transport/service";

export default async function Page({ searchParams }: { searchParams: Promise<{ shipmentCaseId?: string | string[] }> }) {
  const value = (await searchParams).shipmentCaseId;
  const caseId = typeof value === "string" ? value : undefined;
  const shipmentCase = caseId ? await transportService.getCase(caseId) : null;
  const initialCaseSelection = shipmentCase?.lifecycle === "OPEN" && shipmentCase.status === "RECEIVED_IN_DUBAI"
    ? [{ id: shipmentCase.id, identifier: shipmentCase.identifier, status: shipmentCase.status, lifecycle: shipmentCase.lifecycle, vehicle: { identifier: shipmentCase.vehicle.identifier, vin: shipmentCase.vehicle.vin, manufacturer: shipmentCase.vehicle.manufacturer, model: shipmentCase.vehicle.model } }]
    : [];
  return <CreateForm kind="voyages" initialCaseSelection={initialCaseSelection} />;
}

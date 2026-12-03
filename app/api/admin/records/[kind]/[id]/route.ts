import { authorizeAdminApi } from "@/lib/auth/api";
import { prisma } from "@/lib/prisma";
import { disabledFeatureResponse } from "@/lib/features";

type Kind = "vehicles" | "customers" | "voyages" | "carriers" | "trips" | "cost-categories";
const blocked = (message: string) => Response.json({ error: { code: "DELETE_RESTRICTED", message } }, { status: 409 });

export async function DELETE(_request: Request, context: { params: Promise<{ kind: string; id: string }> }) {
  const auth = await authorizeAdminApi();
  if (auth.response) return auth.response;
  const { kind, id } = await context.params;
  const feature = kind === "voyages" ? "seaVoyages" : kind === "carriers" ? "carriers" : kind === "trips" ? ["landTrips", "carriers"] as const : null;
  if (feature) {
    for (const name of Array.isArray(feature) ? feature : [feature]) {
      const response = disabledFeatureResponse(name);
      if (response) return response;
    }
  }
  const supported: Kind[] = ["vehicles", "customers", "voyages", "carriers", "trips", "cost-categories"];
  if (!supported.includes(kind as Kind) || !/^[A-Za-z0-9_-]{1,40}$/.test(id)) return Response.json({ error: { code: "NOT_FOUND", message: "مورد پیدا نشد." } }, { status: 404 });
  try {
    await prisma.$transaction(async tx => {
      const auditDelete = (entityType: string, snapshot: object) => tx.recordDeletion.create({ data: { entityType, entityId: id, actorId: auth.employee!.id, snapshot } });
      if (kind === "vehicles") {
        const row = await tx.vehicle.findUnique({ where: { id }, include: { _count: { select: { shipmentCases: true, customerRelationships: true, costs: true, smsEvents: true, importRows: true } } } });
        if (!row) throw new Error("NOT_FOUND");
        if (Object.values(row._count).some(count => count > 0)) throw new Error("HISTORY");
        await auditDelete("vehicle", { vin: row.vin, manufacturer: row.manufacturer, model: row.model, modelYear: row.modelYear });
        await tx.vehicle.delete({ where: { id } });
      } else if (kind === "customers") {
        const row = await tx.customer.findUnique({ where: { id }, include: { _count: { select: { relationships: true, smsEvents: true } } } });
        if (!row) throw new Error("NOT_FOUND");
        if (Object.values(row._count).some(count => count > 0)) throw new Error("HISTORY");
        await auditDelete("customer", { displayName: row.displayName, type: row.type });
        await tx.customer.delete({ where: { id } });
      } else if (kind === "voyages") {
        const row = await tx.seaVoyage.findUnique({ where: { id }, include: { _count: { select: { assignments: true } } } });
        if (!row) throw new Error("NOT_FOUND");
        if (row._count.assignments) throw new Error("HISTORY");
        await auditDelete("voyage", { identifier: row.identifier, vesselName: row.vesselName });
        await tx.seaVoyage.delete({ where: { id } });
      } else if (kind === "carriers") {
        const row = await tx.carrier.findUnique({ where: { id }, include: { _count: { select: { trips: true } } } });
        if (!row) throw new Error("NOT_FOUND");
        if (row._count.trips) throw new Error("HISTORY");
        await auditDelete("carrier", { identifier: row.identifier, registrationPlate: row.registrationPlate, driverName: row.driverName });
        await tx.carrier.delete({ where: { id } });
      } else if (kind === "trips") {
        const row = await tx.carrierTrip.findUnique({ where: { id }, include: { _count: { select: { assignments: true } } } });
        if (!row) throw new Error("NOT_FOUND");
        if (row._count.assignments) throw new Error("HISTORY");
        await auditDelete("carrierTrip", { carrierId: row.carrierId, destination: row.destination });
        await tx.carrierTrip.delete({ where: { id } });
      } else {
        const row = await tx.costCategory.findUnique({ where: { id }, include: { _count: { select: { costs: true } } } });
        if (!row) throw new Error("NOT_FOUND");
        if (row._count.costs) throw new Error("HISTORY");
        await auditDelete("costCategory", { name: row.name });
        await tx.costCategory.delete({ where: { id } });
      }
    });
    return Response.json({ data: { id, deleted: true } });
  } catch (error) {
    const reason = error instanceof Error ? error.message : "";
    if (reason === "NOT_FOUND") return Response.json({ error: { code: "NOT_FOUND", message: "مورد پیدا نشد." } }, { status: 404 });
    if (reason === "HISTORY" || (typeof error === "object" && error !== null && "code" in error && error.code === "P2003")) return blocked("این مورد سابقه یا اطلاعات وابسته دارد و قابل حذف نیست.");
    console.error("Administrative record deletion failed", error);
    return Response.json({ error: { code: "DELETE_FAILED", message: "حذف انجام نشد." } }, { status: 500 });
  }
}

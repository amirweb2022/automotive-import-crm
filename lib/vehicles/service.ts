import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { customerService } from "@/lib/customers/service";
import { CustomerError } from "@/lib/customers/service";
import { vehicleRepository } from "./repository";
import { nextTransportIdentifier } from "@/lib/transport/identifiers";
import type { VehicleInput, VehicleIntakeInput } from "./validation";
import { toVehicleListItemDTO } from "./dto";

export const vehicleService = {
  create(input: VehicleInput) { return vehicleRepository.create(input); },
  update(id: string, data: Parameters<typeof vehicleRepository.update>[1]) { return vehicleRepository.update(id, data); },
  async createWithin(tx: Prisma.TransactionClient, input: VehicleInput) {
    const { chassisSuffix, ...vehicleData } = input;
    return tx.vehicle.create({ data: { ...vehicleData, vin: chassisSuffix, identifier: await nextTransportIdentifier(tx, "vehicle") } });
  },
  async createIntake(input: VehicleIntakeInput, actorId: string) {
    const { customerId, newCustomer, createShipmentCase, estimatedArrivalAt, clearanceResponsibility, caseNotes, ...vehicleInput } = input;
    return prisma.$transaction(async tx => {
      const customer = newCustomer
        ? await customerService.createWithin(tx, newCustomer)
        : customerId
          ? await tx.customer.findUnique({ where: { id: customerId }, select: { id: true } })
          : null;
      if (customerId && !customer) throw new CustomerError("CUSTOMER_NOT_FOUND", "Customer not found", 404);

      const vehicle = await this.createWithin(tx, vehicleInput);
      if (customer) await tx.vehicleCustomerRelationship.create({ data: { vehicleId: vehicle.id, customerId: customer.id, createdById: actorId } });

      let shipmentCaseId: string | null = null;
      if (createShipmentCase) {
        const shipmentCase = await tx.shipmentCase.create({
          data: { vehicleId: vehicle.id, vehicleAssignedById: actorId, identifier: await nextTransportIdentifier(tx, "shipmentCase"), status: "RECEIVED_IN_DUBAI", estimatedArrivalAt, clearanceResponsibility: clearanceResponsibility ?? null, notes: caseNotes ?? null },
        });
        shipmentCaseId = shipmentCase.id;
        await tx.shipmentStatusHistory.create({ data: { shipmentCaseId, toStatus: "RECEIVED_IN_DUBAI", actorId, reason: "Shipment case created during vehicle intake" } });
        if (clearanceResponsibility) await tx.clearanceResponsibilityHistory.create({ data: { shipmentCaseId, newValue: clearanceResponsibility, actorId, reason: "Selected when case was created" } });
      }
      return { ...vehicle, shipmentCaseId };
    });
  },
  get(id: string) {
    return vehicleRepository.findById(id);
  },
  async search(query: string, page: number, pageSize: number, from?: string, to?: string) {
    const result = await vehicleRepository.search(query, page, pageSize, from, to);
    return { ...result, items: result.items.map(toVehicleListItemDTO) };
  },
};

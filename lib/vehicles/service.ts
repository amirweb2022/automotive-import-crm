import { Prisma } from "@/generated/prisma/client";
import { vehicleRepository } from "./repository";
import type { VehicleInput } from "./validation";

export const vehicleService = {
  create(input: VehicleInput) { return vehicleRepository.create(input); },
  update(id: string, data: Parameters<typeof vehicleRepository.update>[1]) { return vehicleRepository.update(id, data); },
  async createWithin(tx: Prisma.TransactionClient, input: VehicleInput) {
    const { chassisSuffix, ...vehicleData } = input;
    return tx.vehicle.create({ data: { ...vehicleData, vin: chassisSuffix } });
  },
  get(id: string) {
    return vehicleRepository.findById(id);
  },
  search(query: string, page: number, pageSize: number, from?: string, to?: string) {
    return vehicleRepository.search(query, page, pageSize, from, to);
  },
};

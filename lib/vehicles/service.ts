import { Prisma } from "@/generated/prisma/client";
import { vehicleRepository } from "./repository";
import type { VehicleInput } from "./validation";

export class DuplicateVinError extends Error {}

export const vehicleService = {
  async create(input: VehicleInput) {
    try {
      return await vehicleRepository.create(input);
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
        throw new DuplicateVinError("A vehicle with this VIN already exists");
      }
      throw error;
    }
  },
  async createWithin(tx: Prisma.TransactionClient, input: VehicleInput) {
    try {
      return await tx.vehicle.create({ data: input });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
        throw new DuplicateVinError("A vehicle with this VIN already exists");
      }
      throw error;
    }
  },
  get(id: string) {
    return vehicleRepository.findById(id);
  },
  search(query: string, page: number, pageSize: number) {
    return vehicleRepository.search(query, page, pageSize);
  },
};

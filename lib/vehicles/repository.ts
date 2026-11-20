import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import type { VehicleInput } from "./validation";

export const vehicleRepository = {
  create(data: VehicleInput) {
    return prisma.vehicle.create({ data });
  },
  findById(id: string) {
    return prisma.vehicle.findUnique({ where: { id } });
  },
  async search(query: string, page: number, pageSize: number) {
    const where: Prisma.VehicleWhereInput = query
      ? { OR: [
          { vin: { contains: query, mode: "insensitive" } },
          { manufacturer: { contains: query, mode: "insensitive" } },
          { model: { contains: query, mode: "insensitive" } },
        ] }
      : {};
    const [items, total] = await Promise.all([
      prisma.vehicle.findMany({ where, orderBy: { createdAt: "desc" }, skip: (page - 1) * pageSize, take: pageSize }),
      prisma.vehicle.count({ where }),
    ]);
    return { items, total, page, pageSize, totalPages: Math.ceil(total / pageSize) };
  },
};

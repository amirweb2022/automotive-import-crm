
import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { nextTransportIdentifier } from "@/lib/transport/identifiers";
import type { CustomerInput } from "./validation";
import { tehranDateTimeRange } from "@/lib/date-only";
import { randomBytes } from "node:crypto";

export class CustomerError extends Error {
  constructor(
    public code: string,
    message: string,
    public status = 409
  ) {
    super(message);
    this.name = "CustomerError";
  }
}

const customerData = (data: CustomerInput) => ({
  ...data,
  registrationNumber:
    data.type === "COMPANY" ? data.registrationNumber : null,
  contactPerson:
    data.type === "COMPANY" ? data.contactPerson : null,
});

export const customerService = {
  async createWithin(tx: Prisma.TransactionClient, data: CustomerInput) {
    const normalized = customerData(data);
    const duplicate = await tx.customer.findFirst({
      where: {
        OR: [
          ...(normalized.phone ? [{ phone: normalized.phone }] : []),
          ...(normalized.nationalId ? [{ type: data.type, nationalId: normalized.nationalId }] : []),
        ],
      },
      select: { id: true },
    });
    if (duplicate) throw new CustomerError("DUPLICATE_CUSTOMER", "Customer identity already exists", 409);
    return tx.customer.create({ data: { ...normalized, trackingToken: randomBytes(32).toString("base64url"), identifier: await nextTransportIdentifier(tx, "customer") } });
  },
  async create(data: CustomerInput) {
    try {
      return await prisma.$transaction(tx => this.createWithin(tx, data));
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2002"
      ) {
        throw new CustomerError(
          "DUPLICATE_CUSTOMER",
          "Customer identity already exists",
          409
        );
      }

      throw error;
    }
  },

  async update(id: string, data: CustomerInput) {
    const normalized = customerData(data);

    const duplicate = await prisma.customer.findFirst({
      where: {
        id: { not: id },
        OR: [
          ...(normalized.phone ? [{ phone: normalized.phone }] : []),
          ...(normalized.nationalId
            ? [
                {
                  type: data.type,
                  nationalId: normalized.nationalId,
                },
              ]
            : []),
        ],
      },
      select: { id: true },
    });

    if (duplicate) {
      throw new CustomerError(
        "DUPLICATE_CUSTOMER",
        "Customer identity already exists",
        409
      );
    }

    try {
      return await prisma.customer.update({
        where: { id },
        data: normalized,
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError) {
        if (error.code === "P2002") {
          throw new CustomerError(
            "DUPLICATE_CUSTOMER",
            "Customer identity already exists",
            409
          );
        }

        if (error.code === "P2025") {
          throw new CustomerError(
            "NOT_FOUND",
            "Customer not found",
            404
          );
        }
      }

      throw error;
    }
  },

  get(id: string) {
    return prisma.customer.findUnique({
      where: { id },
      include: {
        relationships: {
          include: {
            vehicle: {
              include: {
                shipmentCases: {
                  where: { lifecycle: "OPEN" },
                  include: { clearanceProcess: { select: { id: true, identifier: true, completedAt: true } } },
                  take: 1,
                  orderBy: { createdAt: "desc" },
                },
              },
            },
          },
          orderBy: { startedAt: "desc" },
        },
      },
    });
  },

  async search(q: string, page: number, pageSize: number, from?: string, to?: string) {
    const where: Prisma.CustomerWhereInput = { ...(q
      ? {
          OR: [
            { identifier: { contains: q, mode: "insensitive" } },
            {
              displayName: {
                contains: q,
                mode: "insensitive",
              },
            },
            {
              phone: {
                contains: q,
              },
            },
            {
              nationalId: {
                contains: q,
              },
            },
          ],
        }
      : {}), ...((from || to) ? { createdAt: tehranDateTimeRange(from, to) } : {}) };

    const [items, total] = await Promise.all([
      prisma.customer.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      prisma.customer.count({ where }),
    ]);

    return {
      items,
      total,
      page,
      pageSize,
      totalPages: Math.ceil(total / pageSize),
    };
  },

  async assign(
    vehicleId: string,
    customerId: string,
    actorId: string,
    changeReason?: string | null
  ) {
    return prisma.$transaction(
      async (tx) => {
        const vehicles = await tx.$queryRaw<{ id: string }[]>`
          SELECT "id"
          FROM "vehicles"
          WHERE "id" = ${vehicleId}
          FOR UPDATE
        `;

        if (!vehicles[0]) {
          throw new CustomerError(
            "VEHICLE_NOT_FOUND",
            "Vehicle not found",
            404
          );
        }

        const customer = await tx.customer.findUnique({
          where: { id: customerId },
          select: { id: true },
        });

        if (!customer) {
          throw new CustomerError(
            "CUSTOMER_NOT_FOUND",
            "Customer not found",
            404
          );
        }

        const current =
          await tx.vehicleCustomerRelationship.findFirst({
            where: {
              vehicleId,
              endedAt: null,
            },
          });

        if (current?.customerId === customerId) {
          return current;
        }

        const now = new Date();

        if (current) {
          await tx.vehicleCustomerRelationship.update({
            where: { id: current.id },
            data: { endedAt: now },
          });
        }

        return tx.vehicleCustomerRelationship.create({
          data: {
            vehicleId,
            customerId,
            createdById: actorId,
            changeReason: changeReason ?? null,
          },
        });
      },
      {
        isolationLevel: "Serializable",
      }
    );
  },

  history(vehicleId: string) {
    return prisma.vehicleCustomerRelationship.findMany({
      where: { vehicleId },
      include: {
        customer: true,
        createdBy: {
          select: {
            id: true,
            fullName: true,
          },
        },
      },
      orderBy: {
        startedAt: "desc",
      },
    });
  },
};

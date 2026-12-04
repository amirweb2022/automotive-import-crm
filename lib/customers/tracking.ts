import { prisma } from "@/lib/prisma";

export async function getCustomerTracking(token: string) {
  return prisma.customer.findUnique({
    where: { trackingToken: token },
    select: {
      displayName: true,
      relationships: {
        where: { endedAt: null },
        select: {
          vehicle: {
            select: {
              identifier: true,
              manufacturer: true,
              model: true,
              modelYear: true,
              shipmentCases: {
                where: { lifecycle: "OPEN" },
                orderBy: { createdAt: "desc" },
                take: 1,
                select: {
                  identifier: true,
                  status: true,
                  statusHistory: { orderBy: { occurredAt: "desc" }, take: 1, select: { occurredAt: true } },
                  parkingHistory: { orderBy: { occurredAt: "desc" }, take: 1, select: { newValue: true } },
                },
              },
            },
          },
        },
      },
    },
  });
}

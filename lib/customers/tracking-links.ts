import { prisma } from "@/lib/prisma";
import { normalizePhone } from "./validation";
import { normalizeSearchDigits } from "@/lib/vehicles/search";

export const trackingLinksService = {
  async search(query: string, page: number, pageSize: number) {
    const q = query.trim();
    const digits = normalizeSearchDigits(q).replace(/\D/g, "");
    const phoneQueries = digits
      ? [
          { phone: { contains: digits } },
          { phone: { contains: normalizePhone(digits) } },
        ]
      : [];
    const where = {
      relationships: {
        some: {
          endedAt: null,
          vehicle: { shipmentCases: { some: { lifecycle: "OPEN" as const } } },
        },
      },
      ...(q
        ? {
            OR: [
              { displayName: { contains: q, mode: "insensitive" as const } },
              ...phoneQueries,
            ],
          }
        : {}),
    };

    const [items, total] = await Promise.all([
      prisma.customer.findMany({
        where,
        select: { id: true, displayName: true, trackingToken: true, createdAt: true },
        orderBy: [{ createdAt: "desc" }, { id: "asc" }],
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      prisma.customer.count({ where }),
    ]);

    return { items, total, page, pageSize, totalPages: Math.ceil(total / pageSize) };
  },
};

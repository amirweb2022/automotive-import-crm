import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { eventQuerySchema } from "./validation";

export const smsService = {
  async listEvents(raw: Record<string, unknown>) {
    const query = eventQuerySchema.parse(raw);
    const where: Prisma.SmsEventWhereInput = { ...(query.eventType ? { eventType: query.eventType } : {}), ...(query.status ? { status: query.status } : {}), ...(query.q ? { OR: [{ vehicle: { vin: { contains: query.q, mode: "insensitive" } } }, { customer: { displayName: { contains: query.q, mode: "insensitive" } } }] } : {}) };
    const [items, total, groups] = await Promise.all([prisma.smsEvent.findMany({ where, include: { shipmentCase: true, vehicle: { select: { vin: true } }, customer: { select: { displayName: true } } }, orderBy: { createdAt: "desc" }, skip: (query.page - 1) * query.pageSize, take: query.pageSize }), prisma.smsEvent.count({ where }), prisma.smsEvent.groupBy({ by: ["status"], _count: { _all: true } })]);
    const counts = { PENDING: 0, SKIPPED: 0, FAILED: 0, SENT: 0 };
    for (const group of groups) counts[group.status] = group._count._all;
    return { items, total, page: query.page, pageSize: query.pageSize, totalPages: Math.ceil(total / query.pageSize), counts };
  },
  getEvent(id: string) { return prisma.smsEvent.findUnique({ where: { id }, include: { shipmentCase: true, vehicle: { select: { vin: true } }, customer: { select: { displayName: true } }, statusHistory: { include: { actor: { select: { fullName: true } } } }, attempts: { orderBy: { attemptedAt: "asc" } } } }); },
};

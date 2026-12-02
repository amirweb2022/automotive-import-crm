import { createHash } from "node:crypto";
import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { nextTransportIdentifier } from "@/lib/transport/identifiers";
import type { z } from "zod";
import type { costInput } from "./validation";

export class CostError extends Error { constructor(public code: string, message: string, public status = 409) { super(message); } }
const paid = (payments: { amount: Prisma.Decimal }[]) => payments.reduce((sum, p) => sum.plus(p.amount), new Prisma.Decimal(0));
const paymentPayloadHash = (amount: Prisma.Decimal, paidAt: Date, reference: string | null, notes: string | null) => createHash("sha256").update(JSON.stringify({ amount: amount.toFixed(4), paidAt: paidAt.toISOString(), reference, notes })).digest("hex");
type CostCreateInput = z.infer<typeof costInput>;
export const costService = {
  async list(vehicleId: string) {
    const vehicle = await prisma.vehicle.findUnique({ where: { id: vehicleId }, select: { id: true, vin: true } });
    if (!vehicle) throw new CostError("VEHICLE_NOT_FOUND", "Vehicle not found", 404);
    const costs = await prisma.vehicleCost.findMany({ where: { vehicleId }, include: { category: true, createdBy: { select: { fullName: true } }, payments: { include: { createdBy: { select: { fullName: true } } }, orderBy: { paidAt: "asc" } }, history: { include: { actor: { select: { fullName: true } } }, orderBy: { occurredAt: "asc" } } }, orderBy: { incurredAt: "desc" } });
    const totals = new Map<string, { total: Prisma.Decimal; paid: Prisma.Decimal }>();
    const items = costs.map(c => { const sum = paid(c.payments); const entry = totals.get(c.currency) ?? { total: new Prisma.Decimal(0), paid: new Prisma.Decimal(0) }; entry.total = entry.total.plus(c.amount); entry.paid = entry.paid.plus(sum); totals.set(c.currency, entry); return { ...c, amount: c.amount.toString(), paidAmount: sum.toString(), outstandingAmount: c.amount.minus(sum).toString(), paymentStatus: sum.isZero() ? "UNPAID" : sum.equals(c.amount) ? "PAID" : "PARTIALLY_PAID", payments: c.payments.map(p => ({ ...p, amount: p.amount.toString() })) }; });
    return { vehicle, costs: items, totals: [...totals].map(([currency, v]) => ({ currency, total: v.total.toString(), paid: v.paid.toString(), outstanding: v.total.minus(v.paid).toString() })) };
  },
  create(vehicleId: string, data: CostCreateInput, actorId: string) {
    return prisma.$transaction(async tx => {
      await tx.$queryRaw`SELECT "id" FROM "vehicles" WHERE "id" = ${vehicleId} FOR UPDATE`;
      if (!await tx.vehicle.findUnique({ where: { id: vehicleId } })) throw new CostError("VEHICLE_NOT_FOUND", "Vehicle not found", 404);
      const amount = new Prisma.Decimal(data.amount);
      const payment = data.initialPayment;
      const normalizedReference = payment?.reference?.trim() || null;
      const normalizedNotes = payment?.notes?.trim() || null;
      const creationPayloadHash = data.creationIdempotencyKey ? createHash("sha256").update(JSON.stringify({
        categoryId: data.categoryId, description: data.description, amount: amount.toFixed(4), currency: data.currency,
        incurredAt: data.incurredAt.toISOString().slice(0, 10), notes: data.notes ?? null,
        initialPayment: payment ? { amount: payment.amount, paidAt: payment.paidAt.toISOString().slice(0, 10), reference: normalizedReference, notes: normalizedNotes, idempotencyKey: payment.idempotencyKey } : null,
      })).digest("hex") : null;

      if (data.creationIdempotencyKey) {
        const prior = await tx.vehicleCost.findUnique({ where: { creationIdempotencyKey: data.creationIdempotencyKey }, include: { payments: true } });
        if (prior) {
          if (prior.vehicleId !== vehicleId || prior.creationPayloadHash !== creationPayloadHash) throw new CostError("IDEMPOTENCY_CONFLICT", "Cost creation key was already used with different data", 409);
          return { cost: prior, replayed: true };
        }
      }

      const category = await tx.costCategory.findUnique({ where: { id: data.categoryId } });
      if (!category?.isActive) throw new CostError("CATEGORY_INACTIVE", "Active category required", 400);
      if (payment && new Prisma.Decimal(payment.amount).greaterThan(amount)) throw new CostError("OVERPAYMENT", "Initial payment exceeds cost amount", 400);
      const costData = { ...data };
      delete costData.initialPayment;
      delete costData.creationIdempotencyKey;
      const creationIdempotencyKey = data.creationIdempotencyKey;
      const cost = await tx.vehicleCost.create({ data: { ...costData, identifier: await nextTransportIdentifier(tx, "cost"), amount, vehicleId, createdById: actorId, ...(creationIdempotencyKey ? { creationIdempotencyKey, creationPayloadHash } : {}) } });
      await tx.costHistory.create({ data: { vehicleCostId: cost.id, actorId, action: "CREATED", reason: "Cost recorded", after: { ...costData, amount: data.amount } } });
      if (payment) {
        const paymentAmount = new Prisma.Decimal(payment.amount);
        const paidAt = payment.paidAt;
        const paymentHash = paymentPayloadHash(paymentAmount, paidAt, normalizedReference, normalizedNotes);
        await tx.costPayment.create({ data: { vehicleCostId: cost.id, amount: paymentAmount, paidAt, reference: normalizedReference, notes: normalizedNotes, idempotencyKey: payment.idempotencyKey, payloadHash: paymentHash, createdById: actorId } });
      }
      return { cost, replayed: false };
    });
  },
  update(id: string, data: { categoryId: string; description: string; amount: string; currency: string; incurredAt: Date; notes?: string | null; reason: string }, actorId: string) {
    return prisma.$transaction(async tx => { await tx.$queryRaw`SELECT "id" FROM "vehicle_costs" WHERE "id" = ${id} FOR UPDATE`; const before = await tx.vehicleCost.findUnique({ where: { id }, include: { payments: true } }); if (!before) throw new CostError("NOT_FOUND", "Cost not found", 404); const totalPaid = paid(before.payments); const newAmount = new Prisma.Decimal(data.amount); if (newAmount.lessThan(totalPaid)) throw new CostError("BELOW_PAID", "Cost cannot be less than payments", 400); const category = await tx.costCategory.findUnique({ where: { id: data.categoryId } }); if (!category || (!category.isActive && category.id !== before.categoryId)) throw new CostError("CATEGORY_INACTIVE", "Active category required", 400); const { reason, ...fields } = data; const updated = await tx.vehicleCost.update({ where: { id }, data: { ...fields, amount: newAmount } }); await tx.costHistory.create({ data: { vehicleCostId: id, actorId, action: "UPDATED", reason, before: { ...before, amount: before.amount.toString() }, after: { ...fields, amount: newAmount.toString() } } }); return updated; });
  },
  payment(id: string, data: { amount: string; paidAt: Date; reference?: string | null; notes?: string | null; idempotencyKey: string }, actorId: string) {
    return prisma.$transaction(async tx => { await tx.$queryRaw`SELECT "id" FROM "vehicle_costs" WHERE "id" = ${id} FOR UPDATE`; const cost = await tx.vehicleCost.findUnique({ where: { id }, include: { payments: true } }); if (!cost) throw new CostError("NOT_FOUND", "Cost not found", 404); const amount = new Prisma.Decimal(data.amount); const paidAt = new Date(data.paidAt); const reference = data.reference?.trim() || null; const notes = data.notes?.trim() || null; const payloadHash = paymentPayloadHash(amount, paidAt, reference, notes); const prior = await tx.costPayment.findUnique({ where: { vehicleCostId_idempotencyKey: { vehicleCostId: id, idempotencyKey: data.idempotencyKey } } }); if (prior) { const sameCanonicalData = prior.amount.equals(amount) && prior.paidAt.toISOString().slice(0, 10) === paidAt.toISOString().slice(0, 10) && prior.reference === reference && prior.notes === notes; if (prior.payloadHash !== payloadHash && !sameCanonicalData) throw new CostError("IDEMPOTENCY_CONFLICT", "Idempotency key was already used with different payment data", 409); return { payment: prior, replayed: true }; } const next = paid(cost.payments).plus(amount); if (next.greaterThan(cost.amount)) throw new CostError("OVERPAYMENT", "Payment exceeds outstanding amount", 400); const payment = await tx.costPayment.create({ data: { amount, paidAt, reference, notes, idempotencyKey: data.idempotencyKey, payloadHash, vehicleCostId: id, createdById: actorId } }); return { payment, replayed: false }; });
  },
};

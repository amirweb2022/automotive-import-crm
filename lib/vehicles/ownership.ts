import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { dateOnlyText } from "@/lib/date-only";
import { customerInputSchema } from "@/lib/customers/validation";
import { customerService } from "@/lib/customers/service";

export const transferSchema = z.object({
  effectiveAt: dateOnlyText,
  ownerId: z.string().min(1).optional(),
  newOwner: customerInputSchema.optional(),
  notes: z.string().trim().max(1000).nullable().optional(),
}).refine(value => Boolean(value.ownerId) !== Boolean(value.newOwner), { message: "Select an existing owner or enter a new one" });

export async function transferVehicleOwnership(vehicleId: string, actorId: string, input: z.infer<typeof transferSchema>) {
  return prisma.$transaction(async tx => {
    const vehicles = await tx.$queryRaw<{ id: string }[]>`SELECT "id" FROM "vehicles" WHERE "id" = ${vehicleId} FOR UPDATE`;
    if (!vehicles.length) throw Object.assign(new Error("Vehicle not found"), { status: 404 });
    const owner = input.newOwner
      ? await customerService.createWithin(tx, input.newOwner)
      : await tx.customer.findUnique({ where: { id: input.ownerId! }, select: { id: true } });
    if (!owner) throw Object.assign(new Error("Owner not found"), { status: 404 });
    const latest = await tx.vehicleOwnershipHistory.findFirst({ where: { vehicleId }, orderBy: [{ effectiveAt: "desc" }, { createdAt: "desc" }] });
    if (latest?.ownerId === owner.id) throw Object.assign(new Error("The selected customer is already the recorded owner"), { status: 409 });
    return tx.vehicleOwnershipHistory.create({ data: { vehicleId, ownerId: owner.id, previousOwnerId: latest?.ownerId ?? null, effectiveAt: new Date(`${input.effectiveAt}T00:00:00.000Z`), registeredById: actorId, notes: input.notes ?? null } });
  });
}

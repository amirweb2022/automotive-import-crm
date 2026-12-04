import { z } from "zod";
import { getCurrentEmployee } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { transportService } from "@/lib/transport/service";
import { manualStatusTransitionSchema } from "@/lib/transport/validation";

const schema = z.object({ ...manualStatusTransitionSchema.shape, reason: z.string().trim().max(1000).optional() });
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const employee = await getCurrentEmployee();
  if (!employee) return Response.json({ error: { code: "UNAUTHORIZED" } }, { status: 401 });
  const { id } = await params;
  const input = schema.safeParse(await request.json().catch(() => null));
  if (!input.success) return Response.json({ error: { code: "INVALID_INPUT", issues: input.error.issues } }, { status: 400 });
  const customer = await prisma.customer.findUnique({
    where: { id },
    include: {
      relationships: {
        where: { endedAt: null },
        include: {
          vehicle: {
            include: { shipmentCases: { where: { lifecycle: "OPEN" }, select: { id: true }, take: 1 } },
          },
        },
      },
    },
  });
  if (!customer) return Response.json({ error: { code: "NOT_FOUND" } }, { status: 404 });
  const caseIds = customer.relationships.flatMap(item => item.vehicle.shipmentCases.map(shipment => shipment.id));
  return Response.json({ data: await transportService.transitionEligible(caseIds, input.data.status, employee.id, input.data.reason) });
}

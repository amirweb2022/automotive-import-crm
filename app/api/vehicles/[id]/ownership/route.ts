import { getCurrentEmployee } from "@/lib/auth";
import { transferSchema, transferVehicleOwnership } from "@/lib/vehicles/ownership";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const employee = await getCurrentEmployee();
  if (!employee) return Response.json({ error: { code: "UNAUTHORIZED" } }, { status: 401 });
  const parsed = transferSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: { code: "INVALID_INPUT", issues: parsed.error.issues } }, { status: 400 });
  try {
    const { id } = await params;
    return Response.json({ data: await transferVehicleOwnership(id, employee.id, parsed.data) }, { status: 201 });
  } catch (error) {
    const status = typeof error === "object" && error && "status" in error ? Number(error.status) : 500;
    return Response.json({ error: { code: status === 404 ? "NOT_FOUND" : status === 409 ? "CONFLICT" : "TRANSFER_FAILED", message: error instanceof Error ? error.message : "Transfer failed" } }, { status });
  }
}

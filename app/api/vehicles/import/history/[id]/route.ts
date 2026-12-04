import { getCurrentEmployee } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
export async function GET(_request: Request, context: RouteContext<"/api/vehicles/import/history/[id]">) {
  if (!(await getCurrentEmployee())) return Response.json({ error: { code: "UNAUTHORIZED", message: "برای ادامه، دوباره وارد سامانه شوید." } }, { status: 401 });
  const { id } = await context.params;
  const batch = await prisma.vehicleImportBatch.findUnique({ where: { id }, include: { rows: { orderBy: { excelRowNumber: "asc" }, select: { excelRowNumber: true, vin: true, vehicleData: true, importData: true, classification: true, outcome: true, errors: true, vehicleId: true } } } });
  return batch ? Response.json({ data: { ...batch, rows: batch.rows.map(({ vin, ...row }) => ({ ...row, chassisSuffix: vin })) } }) : Response.json({ error: { code: "NOT_FOUND", message: "سوابق ورود گروهی پیدا نشد." } }, { status: 404 });
}

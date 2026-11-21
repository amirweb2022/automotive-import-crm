import { getCurrentEmployee } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
export async function GET() {
  if (!(await getCurrentEmployee())) return Response.json({ error: { code: "UNAUTHORIZED", message: "Authentication required" } }, { status: 401 });
  return Response.json({ data: await prisma.vehicleImportBatch.findMany({ orderBy: { createdAt: "desc" }, take: 50, select: { id: true, filename: true, createdAt: true, confirmedAt: true, totalRows: true, importedRows: true, rejectedRows: true, status: true } }) });
}

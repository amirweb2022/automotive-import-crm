import { z } from "zod";
import { getCurrentEmployee } from "@/lib/auth";
import { cookies } from "next/headers";
import { confirmImport } from "@/lib/vehicles/excel";
const schema = z.object({ batchId: z.string().min(1) });
export async function POST(request: Request) {
  const employee = await getCurrentEmployee();
  if (!employee) return Response.json({ error: { code: "UNAUTHORIZED", message: "Authentication required" } }, { status: 401 });
  try { const input = schema.parse(await request.json()); const cookieName = `vehicle_import_${input.batchId}`; const jar = await cookies(); const token = jar.get(cookieName)?.value ?? null; const result = await confirmImport(input.batchId, token, employee.id); if (!result.processing) jar.delete(cookieName); return Response.json({ data: result }); }
  catch { return Response.json({ error: { code: "IMPORT_FAILED", message: "تأیید ورود گروهی ناموفق بود." } }, { status: 400 }); }
}

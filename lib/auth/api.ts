import { getCurrentEmployee } from "@/lib/auth";
export async function authorizeAdminApi() {
  const employee = await getCurrentEmployee();
  if (!employee) return { response: Response.json({ error: { code: "UNAUTHORIZED", message: "Authentication required" } }, { status: 401 }), employee: null };
  if (employee.role !== "ADMIN") return { response: Response.json({ error: { code: "FORBIDDEN", message: "Administrator access required" } }, { status: 403 }), employee: null };
  return { response: null, employee };
}

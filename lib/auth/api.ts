import { getCurrentEmployee } from "@/lib/auth";
export async function authorizeAdminApi() {
  const employee = await getCurrentEmployee();
  if (!employee) return { response: Response.json({ error: { code: "UNAUTHORIZED", message: "برای ادامه، دوباره وارد سامانه شوید." } }, { status: 401 }), employee: null };
  if (employee.role !== "ADMIN") return { response: Response.json({ error: { code: "FORBIDDEN", message: "برای انجام این کار دسترسی مدیر لازم است." } }, { status: 403 }), employee: null };
  return { response: null, employee };
}

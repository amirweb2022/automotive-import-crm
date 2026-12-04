import { notFound } from "next/navigation";
import { query } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { EmployeeDetailActions } from "@/components/employees/employee-forms";
export const dynamic = "force-dynamic";
export default async function EmployeeDetailPage({ params }: PageProps<"/employees/[id]">) {
  const actor = await requireAdmin();
  const { id } = await params;
  const result = await query<{ id: string; fullName: string; username: string; role: "ADMIN" | "EMPLOYEE"; isActive: boolean; createdAt: Date; lastLoginAt: Date | null }>(`SELECT id, full_name AS "fullName", username, role, is_active AS "isActive", created_at AS "createdAt", last_login_at AS "lastLoginAt" FROM employees WHERE id = $1`, [id]);
  const employee = result.rows[0];
  if (!employee) notFound();
  const date = (value: Date) => new Intl.DateTimeFormat("fa-IR", { dateStyle: "medium", timeZone: "Asia/Tehran", calendar: "persian" }).format(value);
  return <main className="mx-auto grid w-full max-w-5xl gap-5 p-4 sm:p-6 lg:p-8" dir="rtl"><header className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6"><p className="text-sm font-medium text-indigo-700">جزئیات حساب کاربری</p><h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-950">{employee.fullName}</h1><p className="mt-2 break-words text-sm leading-7 text-slate-600"><bdi>{employee.username}</bdi> · ایجاد حساب: {date(employee.createdAt)} · آخرین ورود: {employee.lastLoginAt ? new Intl.DateTimeFormat("fa-IR", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Tehran", calendar: "persian" }).format(employee.lastLoginAt) : "ثبت نشده"}</p></header><EmployeeDetailActions employee={employee} currentId={actor.id}/></main>;
}

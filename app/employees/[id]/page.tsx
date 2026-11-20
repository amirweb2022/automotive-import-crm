import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { EmployeeDetailActions } from "@/components/employees/employee-forms";
export const dynamic = "force-dynamic";
export default async function EmployeeDetailPage({ params }: PageProps<"/employees/[id]">) { const actor = await requireAdmin(); const { id } = await params; const employee = await prisma.employee.findUnique({ where: { id }, select: { id: true, fullName: true, username: true, role: true, isActive: true, createdAt: true, lastLoginAt: true } }); if (!employee) notFound(); return <section className="employee-page" dir="rtl"><div className="page-heading"><div><p className="eyebrow">جزئیات حساب</p><h1>{employee.fullName}</h1><p className="subtitle">{employee.username} · ایجاد {new Intl.DateTimeFormat("fa-IR", { dateStyle: "medium" }).format(employee.createdAt)} · آخرین ورود {employee.lastLoginAt ? new Intl.DateTimeFormat("fa-IR", { dateStyle: "medium", timeStyle: "short" }).format(employee.lastLoginAt) : "ثبت نشده"}</p></div></div><EmployeeDetailActions employee={employee} currentId={actor.id}/></section> }

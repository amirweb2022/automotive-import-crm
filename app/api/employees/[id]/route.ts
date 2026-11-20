import argon2 from "argon2";
import { prisma } from "@/lib/prisma";
import { authorizeAdminApi } from "@/lib/auth/api";
import { employeeUpdateSchema } from "@/lib/auth/validation";
import { z } from "zod";

const select = { id: true, fullName: true, username: true, role: true, isActive: true, createdAt: true, updatedAt: true, lastLoginAt: true } as const;
export async function GET(_request: Request, context: RouteContext<"/api/employees/[id]">) { const auth = await authorizeAdminApi(); if (auth.response) return auth.response; const { id } = await context.params; const employee = await prisma.employee.findUnique({ where: { id }, select }); return employee ? Response.json({ data: employee }) : Response.json({ error: "کارمند پیدا نشد." }, { status: 404 }); }
export async function PATCH(request: Request, context: RouteContext<"/api/employees/[id]">) {
 const auth = await authorizeAdminApi(); if (auth.response) return auth.response; const actor = auth.employee!; const { id } = await context.params; const parsed = employeeUpdateSchema.safeParse(await request.json().catch(() => null)); if (!parsed.success) return Response.json({ error: "اطلاعات واردشده معتبر نیست." }, { status: 400 });
 try { const employee = await prisma.$transaction(async (tx) => { const target = await tx.employee.findUnique({ where: { id } }); if (!target) throw new Error("NOT_FOUND"); if (actor.id === id && target.isActive && !parsed.data.isActive) throw new Error("SELF_DEACTIVATE"); if (target.role === "ADMIN" && target.isActive && (!parsed.data.isActive || parsed.data.role !== "ADMIN")) { const activeAdmins = await tx.employee.count({ where: { role: "ADMIN", isActive: true } }); if (activeAdmins <= 1) throw new Error("LAST_ADMIN"); } const updated = await tx.employee.update({ where: { id }, data: parsed.data, select }); if (!parsed.data.isActive) await tx.employeeSession.updateMany({ where: { employeeId: id, revokedAt: null }, data: { revokedAt: new Date() } }); return updated; }, { isolationLevel: "Serializable" }); return Response.json({ data: employee }); }
 catch (error) { const reason = error instanceof Error ? error.message : ""; const status = reason === "NOT_FOUND" ? 404 : 409; return Response.json({ error: reason === "NOT_FOUND" ? "کارمند پیدا نشد." : reason === "SELF_DEACTIVATE" ? "امکان غیرفعال‌کردن حساب خودتان وجود ندارد." : reason === "LAST_ADMIN" ? "آخرین مدیر فعال قابل غیرفعال‌سازی یا تغییر نقش نیست." : "تغییر هم‌زمان انجام شد. دوباره تلاش کنید." }, { status }); }
}
export async function POST(request: Request, context: RouteContext<"/api/employees/[id]">) {
 const auth = await authorizeAdminApi(); if (auth.response) return auth.response; const { id } = await context.params; const parsed = z.object({ password: z.string().min(12).max(256) }).safeParse(await request.json().catch(() => null)); if (!parsed.success) return Response.json({ error: "گذرواژه باید دست‌کم ۱۲ نویسه باشد." }, { status: 400 });
 const passwordHash = await argon2.hash(parsed.data.password); const exists = await prisma.employee.findUnique({ where: { id }, select: { id: true } }); if (!exists) return Response.json({ error: "کارمند پیدا نشد." }, { status: 404 });
 await prisma.$transaction([prisma.employee.update({ where: { id }, data: { passwordHash } }), prisma.employeeSession.updateMany({ where: { employeeId: id, revokedAt: null }, data: { revokedAt: new Date() } })]); return Response.json({ data: { passwordReset: true } });
}

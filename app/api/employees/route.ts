import argon2 from "argon2";
import { prisma } from "@/lib/prisma";
import { authorizeAdminApi } from "@/lib/auth/api";
import { employeeSchema } from "@/lib/auth/validation";

export async function GET(request: Request) {
  const auth = await authorizeAdminApi(); if (auth.response) return auth.response; const q = new URL(request.url).searchParams.get("q")?.trim() ?? "";
  const employees = await prisma.employee.findMany({ where: q ? { OR: [{ fullName: { contains: q, mode: "insensitive" } }, { username: { contains: q, mode: "insensitive" } }] } : {}, select: { id: true, fullName: true, username: true, role: true, isActive: true, createdAt: true, updatedAt: true, lastLoginAt: true }, orderBy: { createdAt: "desc" } });
  return Response.json({ data: employees });
}
export async function POST(request: Request) {
  const auth = await authorizeAdminApi(); if (auth.response) return auth.response; const parsed = employeeSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) { const passwordIssue = parsed.error.issues.find((issue) => issue.path[0] === "password"); return Response.json({ error: passwordIssue?.message ?? "اطلاعات واردشده معتبر نیست." }, { status: 400 }); }
  try { const { password, ...data } = parsed.data; const employee = await prisma.employee.create({ data: { ...data, passwordHash: await argon2.hash(password) }, select: { id: true, fullName: true, username: true, role: true, isActive: true, createdAt: true, updatedAt: true, lastLoginAt: true } }); return Response.json({ data: employee }, { status: 201 }); }
  catch (error) { if (typeof error === "object" && error !== null && "code" in error && error.code === "P2002") return Response.json({ error: "نام کاربری از قبل استفاده شده است." }, { status: 409 }); return Response.json({ error: "ایجاد حساب انجام نشد." }, { status: 500 }); }
}

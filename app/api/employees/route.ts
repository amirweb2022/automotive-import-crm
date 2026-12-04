import argon2 from "argon2";
import { randomUUID } from "node:crypto";
import { query } from "@/lib/db";
import { authorizeAdminApi } from "@/lib/auth/api";
import { employeeSchema } from "@/lib/auth/validation";

export async function GET(request: Request) {
  const auth = await authorizeAdminApi(); if (auth.response) return auth.response; const q = new URL(request.url).searchParams.get("q")?.trim() ?? "";
  const result = await query(`SELECT id,full_name AS "fullName",username,role,is_active AS "isActive",created_at AS "createdAt",updated_at AS "updatedAt",last_login_at AS "lastLoginAt" FROM employees ${q?"WHERE full_name ILIKE $1 OR username ILIKE $1":""} ORDER BY created_at DESC`,q?[`%${q.replace(/[\\%_]/g,"\\$&")}%`]:[]);
  return Response.json({ data: result.rows });
}
export async function POST(request: Request) {
  const auth = await authorizeAdminApi(); if (auth.response) return auth.response; const parsed = employeeSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) { const passwordIssue = parsed.error.issues.find((issue) => issue.path[0] === "password"); return Response.json({ error: passwordIssue?.message ?? "اطلاعات واردشده معتبر نیست." }, { status: 400 }); }
  try { const { password, ...data } = parsed.data; const result=await query(`INSERT INTO employees (id,full_name,username,password_hash,role,is_active,updated_at) VALUES ($1,$2,$3,$4,$5,$6,now()) RETURNING id,full_name AS "fullName",username,role,is_active AS "isActive",created_at AS "createdAt",updated_at AS "updatedAt",last_login_at AS "lastLoginAt"`,[randomUUID(),data.fullName,data.username,await argon2.hash(password),data.role,data.isActive]); return Response.json({ data: result.rows[0] }, { status: 201 }); }
  catch (error) { if (typeof error === "object" && error !== null && "code" in error && error.code === "23505") return Response.json({ error: "نام کاربری از قبل استفاده شده است." }, { status: 409 }); return Response.json({ error: "ایجاد حساب انجام نشد." }, { status: 500 }); }
}


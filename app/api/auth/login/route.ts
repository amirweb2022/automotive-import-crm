import argon2 from "argon2";
import { NextResponse } from "next/server";
import { query } from "@/lib/db";
import { clearLoginFailures, createSession, loginAllowed, normalizeUsername, rateKey, recordLoginFailure } from "@/lib/auth";
import { loginSchema } from "@/lib/auth/validation";

const dummyPasswordHash = argon2.hash("invalid-credential-timing-equalizer");

export async function POST(request: Request) {
  const source = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  const raw = await request.json().catch(() => null);
  const parsed = loginSchema.safeParse(raw);
  if (!parsed.success) return NextResponse.json({ error: "نام کاربری یا گذرواژه نادرست است." }, { status: 400 });
  const username = normalizeUsername(parsed.data.username);
  const key = rateKey(`${source}:${username}`);
  if (!(await loginAllowed(key))) return NextResponse.json({ error: "نام کاربری یا گذرواژه نادرست است." }, { status: 429 });
  const result = await query<{ id: string; fullName: string; username: string; role: "ADMIN" | "EMPLOYEE"; isActive: boolean; passwordHash: string }>(
    `SELECT id, full_name AS "fullName", username, role, is_active AS "isActive", password_hash AS "passwordHash"
     FROM employees WHERE username = $1`, [username]);
  const employee = result.rows[0] ?? null;
  const validPassword = await argon2.verify(employee?.passwordHash ?? await dummyPasswordHash, parsed.data.password).catch(() => false);
  if (!employee?.isActive || !validPassword) { await recordLoginFailure(key); return NextResponse.json({ error: "نام کاربری یا گذرواژه نادرست است." }, { status: 401 }); }
  await clearLoginFailures(key);
  await query("UPDATE employees SET last_login_at = now(), updated_at = now() WHERE id = $1", [employee.id]);
  await createSession(employee.id);
  return NextResponse.json({ data: { id: employee.id, fullName: employee.fullName, username: employee.username, role: employee.role } });
}

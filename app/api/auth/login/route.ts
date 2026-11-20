import argon2 from "argon2";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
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
  const employee = await prisma.employee.findUnique({ where: { username } });
  const validPassword = await argon2.verify(employee?.passwordHash ?? await dummyPasswordHash, parsed.data.password).catch(() => false);
  if (!employee?.isActive || !validPassword) { await recordLoginFailure(key); return NextResponse.json({ error: "نام کاربری یا گذرواژه نادرست است." }, { status: 401 }); }
  await clearLoginFailures(key);
  await prisma.employee.update({ where: { id: employee.id }, data: { lastLoginAt: new Date() } });
  await createSession(employee.id);
  return NextResponse.json({ data: { id: employee.id, fullName: employee.fullName, username: employee.username, role: employee.role } });
}

import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { prisma } from "@/lib/prisma";
import type { Employee } from "@/generated/prisma/client";

export const SESSION_COOKIE = "automotive_session";
const SESSION_DAYS = 7;
export const normalizeUsername = (value: string) => value.normalize("NFKC").trim().toLowerCase();
const hashToken = (value: string) => createHash("sha256").update(value).digest("hex");
export type SafeEmployee = Pick<Employee, "id" | "fullName" | "username" | "role" | "isActive" | "createdAt" | "updatedAt" | "lastLoginAt">;
const safeSelect = { id: true, fullName: true, username: true, role: true, isActive: true, createdAt: true, updatedAt: true, lastLoginAt: true } as const;
const getEmployeeForSession = cache(async (tokenHash: string): Promise<SafeEmployee | null> => {
  const session = await prisma.employeeSession.findUnique({ where: { tokenHash }, include: { employee: { select: safeSelect } } });
  if (!session || session.revokedAt || session.expiresAt <= new Date() || !session.employee.isActive) return null;
  return session.employee;
});

export async function createSession(employeeId: string) {
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 86400_000);
  await prisma.employeeSession.create({ data: { employeeId, tokenHash: hashToken(token), expiresAt } });
  (await cookies()).set(SESSION_COOKIE, token, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", expires: expiresAt });
}

export async function getCurrentEmployee(): Promise<SafeEmployee | null> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;
  return getEmployeeForSession(hashToken(token));
}

export async function requireAuth() { const employee = await getCurrentEmployee(); if (!employee) redirect("/login"); return employee; }
export async function requireAdmin() { const employee = await requireAuth(); if (employee.role !== "ADMIN") redirect("/"); return employee; }

export async function revokeCurrentSession() {
  const jar = await cookies(); const token = jar.get(SESSION_COOKIE)?.value;
  if (token) await prisma.employeeSession.updateMany({ where: { tokenHash: hashToken(token), revokedAt: null }, data: { revokedAt: new Date() } });
  jar.delete(SESSION_COOKIE);
}

export async function loginAllowed(key: string) {
  const row = await prisma.loginAttempt.findUnique({ where: { key } });
  if (row?.blockedUntil && row.blockedUntil > new Date()) return false;
  return true;
}
export async function recordLoginFailure(key: string) {
  const now = new Date(); const window = 15 * 60_000;
  await prisma.$executeRaw`INSERT INTO "login_attempts" ("key", "failures", "window_start", "blocked_until", "updated_at") VALUES (${key}, 1, ${now}, NULL, ${now}) ON CONFLICT ("key") DO UPDATE SET "failures" = CASE WHEN "login_attempts"."window_start" < ${new Date(now.getTime() - window)} THEN 1 ELSE "login_attempts"."failures" + 1 END, "window_start" = CASE WHEN "login_attempts"."window_start" < ${new Date(now.getTime() - window)} THEN ${now} ELSE "login_attempts"."window_start" END, "blocked_until" = CASE WHEN (CASE WHEN "login_attempts"."window_start" < ${new Date(now.getTime() - window)} THEN 1 ELSE "login_attempts"."failures" + 1 END) >= 8 THEN ${new Date(now.getTime() + window)} ELSE NULL END, "updated_at" = ${now}`;
}
export async function clearLoginFailures(key: string) { await prisma.loginAttempt.deleteMany({ where: { key } }); }
export const rateKey = (source: string) => createHash("sha256").update(source).digest("hex");

import "server-only";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { query } from "@/lib/db";

export const SESSION_COOKIE = "automotive_session";
const SESSION_DAYS = 7;
export const normalizeUsername = (value: string) => value.normalize("NFKC").trim().toLowerCase();
const hashToken = (value: string) => createHash("sha256").update(value).digest("hex");
export type SafeEmployee = { id: string; fullName: string; username: string; role: "ADMIN" | "EMPLOYEE"; isActive: boolean; createdAt: Date; updatedAt: Date; lastLoginAt: Date | null };
const getEmployeeForSession = cache(async (tokenHash: string): Promise<SafeEmployee | null> => {
  const result = await query<SafeEmployee>(`SELECT e.id, e.full_name AS "fullName", e.username, e.role,
    e.is_active AS "isActive", e.created_at AS "createdAt", e.updated_at AS "updatedAt",
    e.last_login_at AS "lastLoginAt"
    FROM employee_sessions s JOIN employees e ON e.id = s.employee_id
    WHERE s.token_hash = $1 AND s.revoked_at IS NULL AND s.expires_at > now() AND e.is_active`, [tokenHash]);
  return result.rows[0] ?? null;
});

export async function createSession(employeeId: string) {
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 86400_000);
  await query("INSERT INTO employee_sessions (id, employee_id, token_hash, expires_at) VALUES ($1, $2, $3, $4)", [randomUUID(), employeeId, hashToken(token), expiresAt]);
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
  if (token) await query("UPDATE employee_sessions SET revoked_at = now() WHERE token_hash = $1 AND revoked_at IS NULL", [hashToken(token)]);
  jar.delete(SESSION_COOKIE);
}

export async function loginAllowed(key: string) {
  const result = await query<{ allowed: boolean }>("SELECT blocked_until IS NULL OR blocked_until <= now() AS allowed FROM login_attempts WHERE key = $1", [key]);
  return result.rows[0]?.allowed ?? true;
}
export async function recordLoginFailure(key: string) {
  const now = new Date(); const window = 15 * 60_000;
  await query(`INSERT INTO login_attempts (key, failures, window_start, blocked_until, updated_at)
    VALUES ($1, 1, $2, NULL, $2) ON CONFLICT (key) DO UPDATE SET
    failures = CASE WHEN login_attempts.window_start < $3 THEN 1 ELSE login_attempts.failures + 1 END,
    window_start = CASE WHEN login_attempts.window_start < $3 THEN $2 ELSE login_attempts.window_start END,
    blocked_until = CASE WHEN (CASE WHEN login_attempts.window_start < $3 THEN 1 ELSE login_attempts.failures + 1 END) >= 8 THEN $4 ELSE NULL END,
    updated_at = $2`, [key, now, new Date(now.getTime() - window), new Date(now.getTime() + window)]);
}
export async function clearLoginFailures(key: string) { await query("DELETE FROM login_attempts WHERE key = $1", [key]); }
export const rateKey = (source: string) => createHash("sha256").update(source).digest("hex");

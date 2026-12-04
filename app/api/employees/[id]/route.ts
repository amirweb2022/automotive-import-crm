import argon2 from "argon2";
import { query, withTransaction } from "@/lib/db";
import { authorizeAdminApi } from "@/lib/auth/api";
import { employeePasswordResetSchema, employeeUpdateSchema } from "@/lib/auth/validation";

const employeeColumns = `id, full_name AS "fullName", username, role, is_active AS "isActive",
  created_at AS "createdAt", updated_at AS "updatedAt", last_login_at AS "lastLoginAt"`;

export async function GET(_request: Request, context: RouteContext<"/api/employees/[id]">) {
  const auth = await authorizeAdminApi();
  if (auth.response) return auth.response;
  const { id } = await context.params;
  const result = await query(`SELECT ${employeeColumns} FROM employees WHERE id = $1`, [id]);
  return result.rows[0]
    ? Response.json({ data: result.rows[0] })
    : Response.json({ error: "کارمند پیدا نشد." }, { status: 404 });
}

export async function PATCH(request: Request, context: RouteContext<"/api/employees/[id]">) {
  const auth = await authorizeAdminApi();
  if (auth.response) return auth.response;
  const actor = auth.employee!;
  const { id } = await context.params;
  const parsed = employeeUpdateSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success)
    return Response.json({ error: "اطلاعات واردشده معتبر نیست." }, { status: 400 });

  try {
    const employee = await withTransaction(async (client) => {
      const targetResult = await client.query(
        `SELECT id, role, is_active AS "isActive" FROM employees WHERE id = $1 FOR UPDATE`,
        [id],
      );
      const target = targetResult.rows[0] as
        { id: string; role: string; isActive: boolean } | undefined;
      if (!target) throw new Error("NOT_FOUND");
      if (actor.id === id && target.isActive && !parsed.data.isActive)
        throw new Error("SELF_DEACTIVATE");
      if (
        target.role === "ADMIN" &&
        target.isActive &&
        (!parsed.data.isActive || parsed.data.role !== "ADMIN")
      ) {
        const admins = await client.query(
          `SELECT id FROM employees WHERE role = 'ADMIN' AND is_active = true ORDER BY id FOR UPDATE`,
        );
        if (admins.rowCount !== null && admins.rowCount <= 1) throw new Error("LAST_ADMIN");
      }

      const fields: string[] = [];
      const values: unknown[] = [];
      if (parsed.data.fullName !== undefined) {
        values.push(parsed.data.fullName);
        fields.push(`full_name = $${values.length}`);
      }
      if (parsed.data.role !== undefined) {
        values.push(parsed.data.role);
        fields.push(`role = $${values.length}`);
      }
      if (parsed.data.isActive !== undefined) {
        values.push(parsed.data.isActive);
        fields.push(`is_active = $${values.length}`);
      }
      values.push(id);
      const updated = await client.query(
        `UPDATE employees SET ${fields.join(", ")}, updated_at = now() WHERE id = $${values.length} RETURNING ${employeeColumns}`,
        values,
      );
      if (parsed.data.isActive === false)
        await client.query(
          `UPDATE employee_sessions SET revoked_at = now() WHERE employee_id = $1 AND revoked_at IS NULL`,
          [id],
        );
      return updated.rows[0];
    });
    return Response.json({ data: employee });
  } catch (error) {
    const reason = error instanceof Error ? error.message : "";
    const status = reason === "NOT_FOUND" ? 404 : 409;
    const message =
      reason === "NOT_FOUND"
        ? "کارمند پیدا نشد."
        : reason === "SELF_DEACTIVATE"
          ? "امکان غیرفعال‌کردن حساب خودتان وجود ندارد."
          : reason === "LAST_ADMIN"
            ? "آخرین مدیر فعال قابل غیرفعال‌سازی یا تغییر نقش نیست."
            : "تغییر هم‌زمان انجام شد. دوباره تلاش کنید.";
    return Response.json({ error: message }, { status });
  }
}

export async function POST(request: Request, context: RouteContext<"/api/employees/[id]">) {
  const auth = await authorizeAdminApi();
  if (auth.response) return auth.response;
  const { id } = await context.params;
  const parsed = employeePasswordResetSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success)
    return Response.json(
      { error: parsed.error.issues[0]?.message ?? "گذرواژه باید بین ۴ تا ۱۲ نویسه باشد." },
      { status: 400 },
    );
  const passwordHash = await argon2.hash(parsed.data.password);
  const updated = await withTransaction(async (client) => {
    const employee = await client.query(
      `UPDATE employees SET password_hash = $2, updated_at = now() WHERE id = $1 RETURNING id`,
      [id, passwordHash],
    );
    if (!employee.rowCount) return false;
    await client.query(
      `UPDATE employee_sessions SET revoked_at = now() WHERE employee_id = $1 AND revoked_at IS NULL`,
      [id],
    );
    return true;
  });
  if (!updated) return Response.json({ error: "کارمند پیدا نشد." }, { status: 404 });
  return Response.json({ data: { passwordReset: true } });
}

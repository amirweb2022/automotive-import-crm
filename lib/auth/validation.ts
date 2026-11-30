import { z } from "zod";
export const loginSchema = z.object({ username: z.string().min(1).max(80), password: z.string().min(1).max(256) });
export const employeePasswordSchema = z.string().min(4, "گذرواژه باید دست‌کم ۴ نویسه داشته باشد.").max(12, "گذرواژه نباید بیش از ۱۲ نویسه باشد.");
export const employeePasswordResetSchema = z.object({ password: employeePasswordSchema });
export const employeeSchema = z.object({ fullName: z.string().trim().min(2).max(160), username: z.string().trim().min(3).max(80).transform((v) => v.normalize("NFKC").toLowerCase()), password: employeePasswordSchema, role: z.enum(["ADMIN", "EMPLOYEE"]), isActive: z.boolean() });
export const employeeUpdateSchema = z.object({ fullName: z.string().trim().min(2).max(160), role: z.enum(["ADMIN", "EMPLOYEE"]), isActive: z.boolean() });

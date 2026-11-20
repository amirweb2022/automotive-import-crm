CREATE TYPE "EmployeeRole" AS ENUM ('ADMIN', 'EMPLOYEE');
CREATE TABLE "employees" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(), "full_name" VARCHAR(160) NOT NULL,
  "username" VARCHAR(80) NOT NULL, "password_hash" TEXT NOT NULL,
  "role" "EmployeeRole" NOT NULL DEFAULT 'EMPLOYEE', "is_active" BOOLEAN NOT NULL DEFAULT true,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL, "last_login_at" TIMESTAMPTZ(3),
  CONSTRAINT "employees_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "employees_username_key" ON "employees"("username");
CREATE TABLE "employee_sessions" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(), "employee_id" UUID NOT NULL,
  "token_hash" CHAR(64) NOT NULL, "expires_at" TIMESTAMPTZ(3) NOT NULL,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "revoked_at" TIMESTAMPTZ(3),
  CONSTRAINT "employee_sessions_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "employee_sessions_employee_id_fkey" FOREIGN KEY ("employee_id") REFERENCES "employees"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "employee_sessions_token_hash_key" ON "employee_sessions"("token_hash");
CREATE INDEX "employee_sessions_employee_id_expires_at_idx" ON "employee_sessions"("employee_id", "expires_at");
CREATE TABLE "login_attempts" (
  "key" VARCHAR(64) NOT NULL, "failures" INTEGER NOT NULL DEFAULT 0,
  "window_start" TIMESTAMPTZ(3) NOT NULL, "blocked_until" TIMESTAMPTZ(3),
  "updated_at" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "login_attempts_pkey" PRIMARY KEY ("key")
);

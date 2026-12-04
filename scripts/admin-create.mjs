import "dotenv/config";
import { createInterface } from "node:readline/promises";
import { stdin, stdout } from "node:process";
import { randomUUID } from "node:crypto";
import argon2 from "argon2";
import { Pool } from "pg";

async function hidden(prompt) {
  if (!stdin.isTTY || !stdin.setRawMode) throw new Error("Run this command in an interactive terminal.");
  stdout.write(prompt); stdin.setRawMode(true); stdin.resume();
  return await new Promise((resolve, reject) => { let value = ""; const onData = (buffer) => { const char = buffer.toString("utf8"); if (char === "\u0003") { cleanup(); reject(new Error("Cancelled.")); } else if (char === "\r" || char === "\n") { cleanup(); stdout.write("\n"); resolve(value); } else if (char === "\u007f") value = value.slice(0, -1); else value += char; }; const cleanup = () => { stdin.off("data", onData); stdin.setRawMode(false); }; stdin.on("data", onData); });
}
async function main() {
  if (!process.env.DB_URI) throw new Error("DB_URI is required.");
  const pool = new Pool({ connectionString: process.env.DB_URI, max: 1, connectionTimeoutMillis: 10_000 });
  let client;
  let destroyed = false;
  try {
    client = await pool.connect();
    const rl = createInterface({ input: stdin, output: stdout });
    const fullName = (await rl.question("Administrator full name: ")).trim();
    const username = (await rl.question("Administrator username: ")).normalize("NFKC").trim().toLowerCase(); rl.close();
    const password = await hidden("Administrator password (4-12 characters): ");
    const confirmation = await hidden("Confirm password: ");
    if (fullName.length < 2 || username.length < 3 || password.length < 4 || password.length > 12 || password !== confirmation) throw new Error("Enter a valid name and username; passwords must match and contain 4 to 12 characters.");
    const passwordHash = await argon2.hash(password);
    await client.query("BEGIN ISOLATION LEVEL SERIALIZABLE");
    const existing = await client.query("SELECT 1 FROM employees WHERE role = 'ADMIN' LIMIT 1");
    if (existing.rowCount) throw new Error("An administrator already exists; bootstrap is disabled.");
    await client.query(
      `INSERT INTO employees (id, full_name, username, role, is_active, password_hash, created_at, updated_at)
       VALUES ($1, $2, $3, 'ADMIN', TRUE, $4, now(), now())`,
      [randomUUID(), fullName, username, passwordHash],
    );
    await client.query("COMMIT");
    stdout.write("Administrator account created.\n");
  } catch (error) {
    if (client) {
      try { await client.query("ROLLBACK"); } catch { client.release(true); destroyed = true; }
    }
    throw error;
  } finally { if (client && !destroyed) client.release(); await pool.end(); }
}
main().catch((error) => { console.error(error instanceof Error ? error.message : "Administrator creation failed."); process.exitCode = 1; });

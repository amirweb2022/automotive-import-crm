import "dotenv/config";
import { createInterface } from "node:readline/promises";
import { stdin, stdout } from "node:process";
import argon2 from "argon2";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../generated/prisma/client.ts";

async function hidden(prompt) {
  if (!stdin.isTTY || !stdin.setRawMode) throw new Error("Run this command in an interactive terminal.");
  stdout.write(prompt); stdin.setRawMode(true); stdin.resume();
  return await new Promise((resolve, reject) => { let value = ""; const onData = (buffer) => { const char = buffer.toString("utf8"); if (char === "\u0003") { cleanup(); reject(new Error("Cancelled.")); } else if (char === "\r" || char === "\n") { cleanup(); stdout.write("\n"); resolve(value); } else if (char === "\u007f") value = value.slice(0, -1); else value += char; }; const cleanup = () => { stdin.off("data", onData); stdin.setRawMode(false); }; stdin.on("data", onData); });
}
async function main() {
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is required.");
  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) });
  try {
    const rl = createInterface({ input: stdin, output: stdout });
    const fullName = (await rl.question("Administrator full name: ")).trim();
    const username = (await rl.question("Administrator username: ")).normalize("NFKC").trim().toLowerCase(); rl.close();
    const password = await hidden("Administrator password (4-12 characters): ");
    const confirmation = await hidden("Confirm password: ");
    if (fullName.length < 2 || username.length < 3 || password.length < 4 || password.length > 12 || password !== confirmation) throw new Error("Enter a valid name and username; passwords must match and contain 4 to 12 characters.");
    await prisma.$transaction(async (tx) => {
      if (await tx.employee.count({ where: { role: "ADMIN" } })) throw new Error("An administrator already exists; bootstrap is disabled.");
      await tx.employee.create({ data: { fullName, username, role: "ADMIN", isActive: true, passwordHash: await argon2.hash(password) } });
    }, { isolationLevel: "Serializable" });
    stdout.write("Administrator account created.\n");
  } finally { await prisma.$disconnect(); }
}
main().catch((error) => { console.error(error instanceof Error ? error.message : "Administrator creation failed."); process.exitCode = 1; });

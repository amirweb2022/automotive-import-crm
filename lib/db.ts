import "server-only";

import { randomBytes } from "node:crypto";
import { Pool, types, type PoolClient, type QueryResult, type QueryResultRow } from "pg";

// Keep PostgreSQL DATE values consistent with the application's existing Date-based API DTOs.
types.setTypeParser(1082, value => new Date(`${value}T00:00:00.000Z`));

type DatabaseGlobal = typeof globalThis & { automotiveImportPool?: Pool };

const globalWithPool = globalThis as DatabaseGlobal;

function createPool(): Pool {
  const connectionString = process.env.DB_URI;
  if (!connectionString) {
    throw new Error("DB_URI must be configured on the server.");
  }

  const pool = new Pool({
    connectionString,
    max: 5,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 10_000,
    statement_timeout: 30_000,
    idle_in_transaction_session_timeout: 30_000,
    keepAlive: true,
  });

  // Pool errors occur on idle clients and must not expose connection details.
  pool.on("error", () => {
    console.error("An idle PostgreSQL connection failed.");
  });
  return pool;
}

export function getPool(): Pool {
  const pool = globalWithPool.automotiveImportPool ?? createPool();
  globalWithPool.automotiveImportPool = pool;
  return pool;
}

export async function query<Row extends QueryResultRow = QueryResultRow>(
  text: string,
  values: readonly unknown[] = [],
): Promise<QueryResult<Row>> {
  return getPool().query<Row>(text, [...values]);
}

export function newId(): string {
  return `c${randomBytes(16).toString("base64url")}`;
}

export async function withTransaction<Result>(
  work: (client: PoolClient) => Promise<Result>,
): Promise<Result> {
  const client = await getPool().connect();
  let released = false;
  try {
    await client.query("BEGIN");
    const result = await work(client);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    try {
      await client.query("ROLLBACK");
    } catch {
      // Keep the original query error; release(true) discards a broken client.
      client.release(true);
      released = true;
      throw error;
    }
    throw error;
  } finally {
    if (!released) client.release();
  }
}

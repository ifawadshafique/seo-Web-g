import { Pool } from "pg";
import { canUseLocalProxyDatabase } from "./proxy-local-policy";

// This module is replaced by a throwing stub in hosted edge builds.
let pool: Pool | undefined;
let currentConnection: string | undefined;

export async function localProxyQuery<T extends unknown[]>(
  connectionString: string, sql: string, params: (string | null)[],
): Promise<T[]> {
  const url = new URL(connectionString);
  if (!canUseLocalProxyDatabase(url))
    throw new Error("Local PostgreSQL transport is restricted to local development");
  if (!pool || currentConnection !== connectionString) {
    if (pool) await pool.end();
    pool = new Pool({ connectionString, max: 2, connectionTimeoutMillis: 5000 });
    currentConnection = connectionString;
  }
  const result = await pool.query({ text: sql, values: params, rowMode: "array" });
  return result.rows as T[];
}

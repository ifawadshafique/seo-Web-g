export async function localProxyQuery<T extends unknown[]>(
  _connectionString: string, _sql: string, _params: (string | null)[],
): Promise<T[]> {
  void _connectionString; void _sql; void _params;
  throw new Error("Local PostgreSQL transport is unavailable in hosted builds");
}

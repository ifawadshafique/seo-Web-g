import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { SUPABASE_CA } from "./supabase-ca";

const globalDb = globalThis as unknown as { prisma?: PrismaClient };
const makeAdapter = () => {
  const connectionString = process.env.DATABASE_URL;
  const url = connectionString ? new URL(connectionString) : undefined;
  if (url && (/^db\.[a-z]{20}\.supabase\.co$/i.test(url.hostname) ||
    /^[a-z0-9-]+\.pooler\.supabase\.com$/i.test(url.hostname))) {
    // pg's URL SSL query options override the explicit TLS settings.
    for (const option of ["sslmode", "sslcert", "sslkey", "sslrootcert", "ssl"])
      url.searchParams.delete(option);
    return new PrismaPg({
      connectionString: url.toString(),
      ssl: { ca: SUPABASE_CA, rejectUnauthorized: true },
      max: 2,
      connectionTimeoutMillis: 15000,
    });
  }
  return new PrismaPg({ connectionString });
};
const prisma =
  globalDb.prisma ??
  new PrismaClient({ adapter: makeAdapter() });
if (process.env.NODE_ENV !== "production") globalDb.prisma = prisma;
export default prisma;
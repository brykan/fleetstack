/**
 * Prisma client singleton (Prisma 6, queryCompiler + driverAdapters mode: no
 * native engine binaries). SQLite via the libsql adapter for dev; for
 * production Postgres, switch the datasource provider and use
 * @prisma/adapter-pg with your Supabase/Neon connection string.
 */
import { PrismaClient } from '@prisma/client';
import { PrismaLibSQL } from '@prisma/adapter-libsql';

export function createPrismaClient(): PrismaClient {
  const url = process.env.DATABASE_URL ?? 'file:./prisma/dev.db';
  const adapter = new PrismaLibSQL({ url });
  return new PrismaClient({ adapter });
}

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const db = globalForPrisma.prisma ?? createPrismaClient();

if (process.env.NODE_ENV !== 'production') globalForPrisma.prisma = db;

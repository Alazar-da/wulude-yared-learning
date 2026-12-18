import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';

// One client per server process (Next.js dev reloads modules, so keep it on globalThis).
const g = globalThis;
export const prisma =
  g.__wyPrisma ||
  new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) });
if (process.env.NODE_ENV !== 'production') g.__wyPrisma = prisma;

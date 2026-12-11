// Tapai le aghi nai lib/prisma.ts banaisakeko chha bhane yo file nalagaunus,
// tyehi use garnus (export name `prisma` hunu parchha).
//
// Prisma 7 ma generated client ko path schema.prisma ko generator `output` anusar hunchha.
// Tala ko import path afno `output` sanga milaunus.
import { PrismaClient } from "../app/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }),
  });

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;
import "server-only";
import { PrismaClient } from "@prisma/client";

/**
 * Prisma client singleton. In development, Next.js hot reloading re-evaluates
 * modules, so the instance is cached on `globalThis` to avoid exhausting
 * database connections.
 *
 * Query errors are not logged here: expected ones (such as a unique-constraint
 * conflict) are handled by the service layer, and unexpected ones propagate and
 * are logged where they are caught, so logging them here would only add noise.
 */
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const db =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: ["warn"],
  });

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = db;
}

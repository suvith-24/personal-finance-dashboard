import "server-only";
import { Prisma } from "@prisma/client";
import { DEFAULT_CATEGORIES } from "@/config/categories";
import { db } from "@/lib/db";
import { ConflictError } from "@/lib/errors";
import { TIMING_SAFE_DUMMY_HASH, hashPassword, verifyPassword } from "@/server/auth/password";

type NewUser = { name: string; email: string; password: string };

/** Creates an account together with its default categories, atomically. */
export async function registerUser({ name, email, password }: NewUser) {
  const passwordHash = await hashPassword(password);
  try {
    return await db.user.create({
      data: {
        name,
        email: email.toLowerCase(),
        passwordHash,
        categories: { createMany: { data: DEFAULT_CATEGORIES.map((c) => ({ ...c })) } },
      },
      select: { id: true, name: true, email: true },
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      throw new ConflictError("An account with this email already exists.");
    }
    throw error;
  }
}

/**
 * Verifies credentials. Always performs exactly one bcrypt comparison so the
 * response time does not reveal whether the email is registered.
 */
export async function authenticateUser(email: string, password: string) {
  const user = await db.user.findUnique({
    where: { email: email.toLowerCase() },
    select: { id: true, passwordHash: true },
  });

  const passwordMatches = await verifyPassword(
    password,
    user?.passwordHash ?? TIMING_SAFE_DUMMY_HASH,
  );

  return user && passwordMatches ? { id: user.id } : null;
}

/** Updates the display name and preferred currency of an account. */
export async function updateProfile(userId: string, input: { name: string; currency: string }) {
  return db.user.update({
    where: { id: userId },
    data: { name: input.name, currency: input.currency },
    select: { id: true, name: true, currency: true },
  });
}

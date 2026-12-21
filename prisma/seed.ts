/**
 * Seeds the database with a demo account and a year of realistic sample data.
 * Safe to run repeatedly: the demo user (and everything it owns) is recreated.
 *
 *   npm run db:seed
 */
import { PrismaClient } from "@prisma/client";
import { DEFAULT_CATEGORIES } from "../src/config/categories";
import { todayUtc } from "../src/lib/dates";
import { hashPassword } from "../src/server/auth/password";
import { DEMO_BUDGETS, DEMO_USER, createRandom, generateDemoTransactions } from "./demo-data";

const prisma = new PrismaClient();

async function main() {
  // Cascading foreign keys remove the old demo categories, transactions and budgets.
  await prisma.user.deleteMany({ where: { email: DEMO_USER.email } });

  const user = await prisma.user.create({
    data: {
      name: DEMO_USER.name,
      email: DEMO_USER.email,
      currency: DEMO_USER.currency,
      passwordHash: await hashPassword(DEMO_USER.password),
      categories: { createMany: { data: DEFAULT_CATEGORIES.map((category) => ({ ...category })) } },
    },
    include: { categories: true },
  });

  const categoryId = new Map(user.categories.map((c) => [`${c.type}:${c.name}`, c.id]));
  const idFor = (type: string, name: string) => {
    const id = categoryId.get(`${type}:${name}`);
    if (!id) throw new Error(`Seed references unknown category "${name}" (${type})`);
    return id;
  };

  const transactions = generateDemoTransactions({
    today: todayUtc(),
    months: 12,
    random: createRandom(20_261_221),
  });

  await prisma.transaction.createMany({
    data: transactions.map((t) => ({
      userId: user.id,
      categoryId: idFor(t.type, t.categoryName),
      type: t.type,
      amountCents: t.amountCents,
      description: t.description,
      notes: t.notes ?? null,
      date: t.date,
    })),
  });

  await prisma.budget.createMany({
    data: DEMO_BUDGETS.map((b) => ({
      userId: user.id,
      categoryId: idFor("EXPENSE", b.categoryName),
      amountCents: b.amountCents,
      alertThreshold: b.alertThreshold,
    })),
  });

  console.info(
    `Seeded demo user ${DEMO_USER.email} with ${user.categories.length} categories, ` +
      `${transactions.length} transactions and ${DEMO_BUDGETS.length} budgets.`,
  );
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

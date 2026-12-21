/**
 * Deterministic generator for the demo account's sample data.
 *
 * Pure functions only (no database access) so the output can be unit tested.
 * Dates are generated relative to `today`, so the demo always shows recent activity.
 */
import { type CategoryKind } from "../src/config/categories";
import { addMonths, daysInMonth, startOfMonth } from "../src/lib/dates";

export type DemoTransaction = {
  categoryName: string;
  type: CategoryKind;
  amountCents: number;
  description: string;
  notes?: string;
  date: Date;
};

export type DemoBudget = {
  categoryName: string;
  amountCents: number;
  alertThreshold: number;
};

export const DEMO_USER = {
  name: "Alex Morgan",
  email: "demo@example.com",
  /** Documented in the README; only ever used for the local demo account. */
  password: "Demo1234!",
  currency: "USD",
} as const;

export const DEMO_BUDGETS: readonly DemoBudget[] = [
  { categoryName: "Groceries", amountCents: 60_000, alertThreshold: 80 },
  { categoryName: "Dining Out", amountCents: 30_000, alertThreshold: 80 },
  { categoryName: "Transportation", amountCents: 25_000, alertThreshold: 80 },
  { categoryName: "Entertainment", amountCents: 15_000, alertThreshold: 75 },
  { categoryName: "Shopping", amountCents: 30_000, alertThreshold: 80 },
  { categoryName: "Subscriptions", amountCents: 3_500, alertThreshold: 80 },
];

export type Random = () => number;

/** Small, fast seeded PRNG (mulberry32) so every seed run produces the same data. */
export function createRandom(seed: number): Random {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
}

function randomInt(random: Random, min: number, max: number): number {
  return Math.floor(random() * (max - min + 1)) + min;
}

function pick<T>(random: Random, items: readonly T[]): T {
  return items[Math.floor(random() * items.length)] as T;
}

type GenerateOptions = {
  today: Date;
  /** Number of calendar months to generate, including the current one. */
  months?: number;
  random: Random;
};

export function generateDemoTransactions({
  today,
  months = 12,
  random,
}: GenerateOptions): DemoTransaction[] {
  const transactions: DemoTransaction[] = [];
  const currentMonthStart = startOfMonth(today);

  for (let offset = months - 1; offset >= 0; offset -= 1) {
    const monthStart = addMonths(currentMonthStart, -offset);
    const year = monthStart.getUTCFullYear();
    const monthIndex = monthStart.getUTCMonth();
    const lastDay = daysInMonth(year, monthIndex);
    const monthNumber = months - offset; // 1 = oldest month

    const add = (
      day: number,
      categoryName: string,
      type: CategoryKind,
      amountCents: number,
      description: string,
      notes?: string,
    ) => {
      const date = new Date(Date.UTC(year, monthIndex, Math.min(day, lastDay)));
      if (date > today) return; // never generate future transactions
      transactions.push({ categoryName, type, amountCents, description, date, notes });
    };

    // --- Income ---------------------------------------------------------
    add(1, "Salary", "INCOME", monthNumber > 6 ? 545_000 : 520_000, "Monthly salary");
    if (random() < 0.45) {
      add(
        randomInt(random, 8, 26),
        "Freelance",
        "INCOME",
        randomInt(random, 60_000, 180_000),
        pick(random, ["Website redesign project", "Logo design", "Consulting session"]),
      );
    }
    if (monthIndex % 3 === 2) {
      add(
        15,
        "Investments",
        "INCOME",
        randomInt(random, 8_000, 20_000),
        "Quarterly dividend payout",
      );
    }
    add(20, "Other Income", "INCOME", randomInt(random, 500, 2_500), "Card cashback rewards");
    if (monthIndex === 11) {
      add(randomInt(random, 18, 24), "Gifts", "INCOME", 15_000, "Holiday gift from family");
    }

    // --- Fixed expenses -------------------------------------------------
    add(1, "Housing", "EXPENSE", 165_000, "Monthly rent");
    add(5, "Utilities", "EXPENSE", randomInt(random, 6_000, 11_500), "Electricity bill");
    add(12, "Utilities", "EXPENSE", 6_500, "Home internet");
    add(18, "Utilities", "EXPENSE", 4_500, "Mobile phone plan");
    add(3, "Subscriptions", "EXPENSE", 1_599, "Video streaming");
    add(9, "Subscriptions", "EXPENSE", 1_099, "Music streaming");
    add(15, "Subscriptions", "EXPENSE", 299, "Cloud storage");
    add(2, "Health", "EXPENSE", 4_500, "Gym membership");

    // --- Variable expenses ----------------------------------------------
    for (let day = randomInt(random, 1, 4); day <= lastDay; day += randomInt(random, 5, 8)) {
      add(
        day,
        "Groceries",
        "EXPENSE",
        randomInt(random, 4_500, 14_000),
        pick(random, ["Supermarket", "Farmers market", "Grocery store", "Bulk store run"]),
      );
    }

    const diningCount = randomInt(random, 5, 9);
    for (let i = 0; i < diningCount; i += 1) {
      add(
        randomInt(random, 1, lastDay),
        "Dining Out",
        "EXPENSE",
        randomInt(random, 1_200, 6_500),
        pick(random, [
          "Coffee shop",
          "Lunch with colleagues",
          "Pizza night",
          "Sushi dinner",
          "Brunch",
          "Takeaway",
        ]),
      );
    }

    const fuelCount = randomInt(random, 2, 3);
    for (let i = 0; i < fuelCount; i += 1) {
      add(
        randomInt(random, 1, lastDay),
        "Transportation",
        "EXPENSE",
        randomInt(random, 4_000, 6_500),
        "Fuel",
      );
    }
    if (random() < 0.6) {
      add(
        randomInt(random, 1, lastDay),
        "Transportation",
        "EXPENSE",
        randomInt(random, 1_200, 3_200),
        "Ride share",
      );
    }

    const funCount = randomInt(random, 1, 3);
    for (let i = 0; i < funCount; i += 1) {
      add(
        randomInt(random, 1, lastDay),
        "Entertainment",
        "EXPENSE",
        randomInt(random, 1_500, 9_000),
        pick(random, [
          "Cinema tickets",
          "Concert tickets",
          "Video game",
          "Museum visit",
          "Bowling night",
        ]),
      );
    }

    const shoppingCount = randomInt(random, 1, 4);
    for (let i = 0; i < shoppingCount; i += 1) {
      add(
        randomInt(random, 1, lastDay),
        "Shopping",
        "EXPENSE",
        randomInt(random, 2_000, 18_000),
        pick(random, ["Clothing", "Electronics accessory", "Home goods", "Books", "Kitchenware"]),
      );
    }

    if (random() < 0.5) {
      add(
        randomInt(random, 1, lastDay),
        "Health",
        "EXPENSE",
        randomInt(random, 900, 4_500),
        "Pharmacy",
      );
    }
    if (monthNumber === 3 || monthNumber === 9) {
      add(
        randomInt(random, 5, 25),
        "Health",
        "EXPENSE",
        12_000,
        "Dental check-up",
        "Covers cleaning and X-rays",
      );
    }
    if (monthNumber === 5 || monthNumber === 11) {
      add(10, "Travel", "EXPENSE", randomInt(random, 35_000, 60_000), "Flight tickets");
      add(
        14,
        "Travel",
        "EXPENSE",
        randomInt(random, 40_000, 80_000),
        "Hotel stay",
        "Long weekend trip",
      );
    }
    if (monthNumber === 2 || monthNumber === 8) {
      add(
        randomInt(random, 1, lastDay),
        "Education",
        "EXPENSE",
        randomInt(random, 4_900, 19_900),
        "Online course",
      );
    }
    if (random() < 0.35) {
      add(
        randomInt(random, 1, lastDay),
        "Other Expenses",
        "EXPENSE",
        randomInt(random, 2_000, 7_500),
        pick(random, ["Gift for a friend", "Charity donation", "Haircut"]),
      );
    }
  }

  return transactions.sort((a, b) => a.date.getTime() - b.date.getTime());
}

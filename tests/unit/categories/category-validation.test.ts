import { describe, expect, it } from "vitest";
import { createCategorySchema, updateCategorySchema } from "@/lib/validations/category";
import { profileSchema } from "@/lib/validations/profile";

describe("createCategorySchema", () => {
  it("accepts a valid category and trims the name", () => {
    expect(
      createCategorySchema.parse({
        name: "  Pets ",
        type: "EXPENSE",
        color: "violet",
        icon: "paw-print",
      }),
    ).toEqual({ name: "Pets", type: "EXPENSE", color: "violet", icon: "paw-print" });
  });

  it("rejects unknown colors and icons", () => {
    const result = createCategorySchema.safeParse({
      name: "Pets",
      type: "EXPENSE",
      color: "#ff0000",
      icon: "skull",
    });
    expect(result.success).toBe(false);
    const paths = result.error?.issues.map((issue) => issue.path[0]);
    expect(paths).toEqual(expect.arrayContaining(["color", "icon"]));
  });

  it("requires a name of at most 40 characters", () => {
    expect(
      createCategorySchema.safeParse({ name: " ", type: "INCOME", color: "blue", icon: "coins" })
        .success,
    ).toBe(false);
    expect(
      createCategorySchema.safeParse({
        name: "x".repeat(41),
        type: "INCOME",
        color: "blue",
        icon: "coins",
      }).success,
    ).toBe(false);
  });
});

describe("updateCategorySchema", () => {
  it("does not allow changing the type", () => {
    const parsed = updateCategorySchema.parse({
      name: "Pets",
      type: "INCOME",
      color: "blue",
      icon: "paw-print",
    });
    expect(parsed).not.toHaveProperty("type");
  });
});

describe("profileSchema", () => {
  it("accepts a supported currency", () => {
    expect(profileSchema.parse({ name: " Alex ", currency: "EUR" })).toEqual({
      name: "Alex",
      currency: "EUR",
    });
  });

  it("rejects unsupported currencies and short names", () => {
    expect(profileSchema.safeParse({ name: "Alex", currency: "XYZ" }).success).toBe(false);
    expect(profileSchema.safeParse({ name: "A", currency: "USD" }).success).toBe(false);
  });
});

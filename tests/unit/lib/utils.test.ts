import { describe, expect, it } from "vitest";
import { cn, getInitials } from "@/lib/utils";

describe("cn", () => {
  it("joins truthy class names and drops falsy values", () => {
    expect(cn("px-2", false, undefined, null, "text-sm")).toBe("px-2 text-sm");
  });

  it("lets later Tailwind utilities override conflicting earlier ones", () => {
    expect(cn("p-2 text-red-500", "p-4", "text-green-600")).toBe("p-4 text-green-600");
  });

  it("supports conditional object syntax", () => {
    expect(cn("base", { active: true, disabled: false })).toBe("base active");
  });
});

describe("getInitials", () => {
  it.each([
    ["Alex Morgan", "AM"],
    ["  jamie   lee  rivera ", "JR"],
    ["Prince", "P"],
    ["", "?"],
  ])("returns initials for %j", (name, expected) => {
    expect(getInitials(name)).toBe(expected);
  });
});

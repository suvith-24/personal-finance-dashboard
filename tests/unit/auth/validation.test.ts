import { describe, expect, it } from "vitest";
import { z } from "zod";
import { loginSchema, registerSchema } from "@/lib/validations/auth";

const validRegistration = {
  name: "  Jamie Rivera ",
  email: "  Jamie@Example.COM ",
  password: "s3cure-pass",
  confirmPassword: "s3cure-pass",
};

const fieldErrors = (result: z.ZodSafeParseResult<unknown>) =>
  result.success ? {} : z.flattenError(result.error).fieldErrors;

describe("registerSchema", () => {
  it("accepts valid input and normalizes name and email", () => {
    const result = registerSchema.parse(validRegistration);
    expect(result.name).toBe("Jamie Rivera");
    expect(result.email).toBe("jamie@example.com");
  });

  it("rejects an invalid email", () => {
    const result = registerSchema.safeParse({ ...validRegistration, email: "not-an-email" });
    expect(fieldErrors(result)).toHaveProperty("email");
  });

  it.each([
    ["short1", "Use at least 8 characters."],
    ["onlyletters", "Include at least one number."],
    ["12345678", "Include at least one letter."],
    [`a1${"x".repeat(71)}`, "Use at most 72 characters."],
  ])("rejects the weak password %s", (password, message) => {
    const result = registerSchema.safeParse({
      ...validRegistration,
      password,
      confirmPassword: password,
    });
    expect(fieldErrors(result)).toMatchObject({ password: expect.arrayContaining([message]) });
  });

  it("requires the confirmation to match", () => {
    const result = registerSchema.safeParse({
      ...validRegistration,
      confirmPassword: "different1",
    });
    expect(fieldErrors(result)).toEqual({ confirmPassword: ["Passwords do not match."] });
  });

  it("requires a name of at least two characters", () => {
    const result = registerSchema.safeParse({ ...validRegistration, name: " J " });
    expect(fieldErrors(result)).toHaveProperty("name");
  });
});

describe("loginSchema", () => {
  it("normalizes the email", () => {
    expect(loginSchema.parse({ email: " A@B.co ", password: "x" }).email).toBe("a@b.co");
  });

  it("requires both fields", () => {
    const result = loginSchema.safeParse({ email: "", password: "" });
    expect(Object.keys(fieldErrors(result)).sort()).toEqual(["email", "password"]);
  });
});

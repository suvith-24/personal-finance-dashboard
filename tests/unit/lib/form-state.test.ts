import { describe, expect, it } from "vitest";
import { z } from "zod";
import { errorState, formText, validationErrorState } from "@/lib/form-state";

describe("validationErrorState", () => {
  it("maps zod issues to field errors and keeps safe values", () => {
    const schema = z.object({ name: z.string().min(2, { error: "Too short" }) });
    const result = schema.safeParse({ name: "a" });
    if (result.success) throw new Error("expected failure");

    expect(validationErrorState(result.error, { name: "a" })).toEqual({
      status: "error",
      message: "Please correct the highlighted fields.",
      fieldErrors: { name: ["Too short"] },
      values: { name: "a" },
    });
  });
});

describe("errorState", () => {
  it("creates a form-level error", () => {
    expect(errorState("Nope")).toEqual({ status: "error", message: "Nope", values: undefined });
  });
});

describe("formText", () => {
  it("returns strings and treats missing or file entries as empty", () => {
    const data = new FormData();
    data.set("name", "Jamie");
    data.set("upload", new Blob(["x"]), "file.txt");
    expect(formText(data, "name")).toBe("Jamie");
    expect(formText(data, "missing")).toBe("");
    expect(formText(data, "upload")).toBe("");
  });
});

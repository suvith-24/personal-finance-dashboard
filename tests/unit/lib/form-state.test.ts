import { describe, expect, it } from "vitest";
import { z } from "zod";
import {
  clearFieldError,
  errorState,
  formText,
  initialFormState,
  validationErrorState,
  type FormState,
} from "@/lib/form-state";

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

describe("clearFieldError", () => {
  it("removes only the edited field's error", () => {
    const state: FormState<"name" | "email"> = {
      status: "error",
      fieldErrors: { name: ["Required"], email: ["Invalid"] },
    };
    expect(clearFieldError(state, "name")).toEqual({
      status: "error",
      fieldErrors: { email: ["Invalid"] },
    });
  });

  it("returns the same object when there is nothing to clear", () => {
    const state: FormState<"name"> = { status: "error", fieldErrors: { name: ["Required"] } };
    expect(clearFieldError(state, "email")).toBe(state);
    expect(clearFieldError(initialFormState, "name")).toBe(initialFormState);
  });
});

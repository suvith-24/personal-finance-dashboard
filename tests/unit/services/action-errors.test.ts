import { describe, expect, it, vi } from "vitest";
import { ConflictError, NotFoundError } from "@/lib/errors";
import { actionErrorState } from "@/server/action-errors";

describe("actionErrorState", () => {
  it("attaches a domain error to its field", () => {
    const state = actionErrorState(new ConflictError("Name taken.", "name"), "Fallback", {
      name: "Rent",
    });
    expect(state).toEqual({
      status: "error",
      fieldErrors: { name: ["Name taken."] },
      values: { name: "Rent" },
    });
  });

  it("shows a domain error without a field as the form message", () => {
    expect(actionErrorState(new NotFoundError("Gone."), "Fallback")).toEqual({
      status: "error",
      message: "Gone.",
      values: undefined,
    });
  });

  it("hides unexpected errors behind the fallback message and logs them", () => {
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
    const failure = new Error("connection refused at 10.0.0.5");

    const state = actionErrorState(failure, "We couldn't save that.");

    expect(state).toEqual({
      status: "error",
      message: "We couldn't save that.",
      values: undefined,
    });
    expect(consoleError).toHaveBeenCalledWith("We couldn't save that.", failure);
    consoleError.mockRestore();
  });
});

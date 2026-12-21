import { describe, expect, it } from "vitest";
import { getPageRange, getPaginationItems } from "@/lib/pagination";

describe("getPaginationItems", () => {
  it("lists every page when there are only a few", () => {
    expect(getPaginationItems(1, 1)).toEqual([1]);
    expect(getPaginationItems(2, 5)).toEqual([1, 2, 3, 4, 5]);
    expect(getPaginationItems(4, 7)).toEqual([1, 2, 3, 4, 5, 6, 7]);
  });

  it("collapses distant pages into ellipses", () => {
    expect(getPaginationItems(10, 20)).toEqual([1, "ellipsis", 9, 10, 11, "ellipsis", 20]);
  });

  it("shows a page number instead of an ellipsis that would hide a single page", () => {
    expect(getPaginationItems(4, 20)).toEqual([1, 2, 3, 4, 5, "ellipsis", 20]);
    expect(getPaginationItems(17, 20)).toEqual([1, "ellipsis", 16, 17, 18, 19, 20]);
  });

  it("handles the first and last page", () => {
    expect(getPaginationItems(1, 20)).toEqual([1, 2, "ellipsis", 20]);
    expect(getPaginationItems(20, 20)).toEqual([1, "ellipsis", 19, 20]);
  });

  it("clamps an out-of-range current page", () => {
    expect(getPaginationItems(99, 20)).toEqual(getPaginationItems(20, 20));
    expect(getPaginationItems(0, 20)).toEqual(getPaginationItems(1, 20));
  });
});

describe("getPageRange", () => {
  it("returns the 1-based inclusive range of the page", () => {
    expect(getPageRange(1, 20, 380)).toEqual({ from: 1, to: 20 });
    expect(getPageRange(2, 20, 380)).toEqual({ from: 21, to: 40 });
    expect(getPageRange(19, 20, 380)).toEqual({ from: 361, to: 380 });
  });

  it("returns zeros for an empty result", () => {
    expect(getPageRange(1, 20, 0)).toEqual({ from: 0, to: 0 });
  });
});

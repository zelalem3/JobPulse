import { describe, expect, it } from "vitest";

import {
  applySearchParamUpdates,
  parseArraySearchParam,
} from "./searchParams";

describe("job search params", () => {
  it("parses comma-separated filters and ignores blank values", () => {
    expect(parseArraySearchParam(" remote, , hybrid ")).toEqual([
      "remote",
      "hybrid",
    ]);
    expect(parseArraySearchParam(null)).toEqual([]);
  });

  it("updates selected values while preserving unrelated query params", () => {
    const current = new URLSearchParams("q=engineer&page=3&source=old");

    const updated = applySearchParamUpdates(current, {
      page: "1",
      source: null,
    });

    expect(updated.get("q")).toBe("engineer");
    expect(updated.get("page")).toBe("1");
    expect(updated.has("source")).toBe(false);
  });
});

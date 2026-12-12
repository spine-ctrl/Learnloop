import { describe, expect, it } from "vitest";

import {
  formatBytes,
  formatCount,
  formatDate,
  formatFullCount,
  formatResourceCount,
  initialsFor,
  titleCase,
} from "./format";

describe("format helpers", () => {
  it("keeps date-only values on the same calendar day", () => {
    expect(formatDate("2026-11-30")).toContain("30");
    expect(formatDate("2026-11-30")).toContain("2026");
  });

  it("builds initials from the first and last name", () => {
    expect(initialsFor("Aisha Khan")).toBe("AK");
    expect(initialsFor("  ")).toBe("LL");
  });

  it("turns status and update keys into readable labels", () => {
    expect(titleCase("needs_changes")).toBe("Needs Changes");
    expect(titleCase("review-status")).toBe("Review Status");
  });

  it("compacts only very large counts and keeps the full value available", () => {
    const plain = new Intl.NumberFormat().format(9999);
    expect(formatCount(9999)).toBe(plain);
    expect(formatCount(12345)).not.toBe("12345");
    expect(formatFullCount(12345)).toBe(new Intl.NumberFormat().format(12345));
  });

  it("pluralises resource counts for zero, one and many", () => {
    expect(formatResourceCount(0)).toBe("0 resources");
    expect(formatResourceCount(1)).toBe("1 resource");
    expect(formatResourceCount(2)).toBe("2 resources");
  });

  it("shows file sizes in readable units", () => {
    expect(formatBytes(null)).toBe("Unknown size");
    expect(formatBytes(512)).toBe("512 B");
    expect(formatBytes(2048)).toBe("2 KB");
    expect(formatBytes(2 * 1024 * 1024)).toBe("2.0 MB");
  });
});

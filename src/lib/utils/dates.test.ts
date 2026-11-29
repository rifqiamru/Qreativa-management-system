import { describe, expect, it } from "vitest";
import { addDays, formatDate, toDateTimeLocal, todayInTz } from "./dates";

describe("dates", () => {
  it("uses WIB for business today", () => {
    expect(todayInTz("Asia/Jakarta", new Date("2026-11-29T18:30:00Z"))).toBe("2026-11-30");
  });
  it("converts timestamps for datetime-local inputs in WIB", () => {
    expect(toDateTimeLocal("2026-11-29T03:05:00Z")).toBe("2026-11-29T10:05");
    expect(toDateTimeLocal(null)).toBe("");
  });
  it("adds days and formats", () => {
    expect(addDays("2026-12-30", 3)).toBe("2027-01-02");
    expect(formatDate("2026-11-29")).toBe("29 Nov 2026");
  });
});

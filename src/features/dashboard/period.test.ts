import { describe, expect, it } from "vitest";
import { resolvePeriod } from "./period";

describe("resolvePeriod", () => {
  const today = "2026-11-29";
  it("defaults to 30 days", () => expect(resolvePeriod({}, today)).toEqual({ from: "2026-10-31", to: today, preset: "30d" }));
  it("supports presets", () => {
    expect(resolvePeriod({ period: "month" }, today).from).toBe("2026-11-01");
    expect(resolvePeriod({ period: "year" }, today).from).toBe("2026-01-01");
  });
  it("accepts a valid custom range and rejects inverted ones", () => {
    expect(resolvePeriod({ from: "2026-01-01", to: "2026-02-01" }, today).preset).toBeNull();
    expect(resolvePeriod({ from: "2026-03-01", to: "2026-02-01" }, today).preset).toBe("30d");
  });
});

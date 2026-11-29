import { describe, expect, it } from "vitest";
import { applyBasisPoints, formatRupiah, multiplyPrice, parseRupiahInput } from "./money";

describe("money", () => {
  it("multiplies without float drift", () => {
    expect(multiplyPrice(19_999, 0.1)).toBe(2000);
    expect(multiplyPrice(1_000_000_000, 12.345)).toBe(12_345_000_000);
  });
  it("applies basis points half-up", () => {
    expect(applyBasisPoints(15, 5000)).toBe(8);
    expect(() => applyBasisPoints(100, 10_001)).toThrow();
  });
  it("parses and formats", () => {
    expect(parseRupiahInput("Rp 12.500")).toBe(12500);
    expect(parseRupiahInput("")).toBeNull();
    expect(formatRupiah(12500)).toBe("Rp 12.500");
  });
});

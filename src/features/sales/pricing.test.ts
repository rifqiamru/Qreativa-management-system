import { describe, expect, it } from "vitest";
import { computeTotals, lineTotal } from "./pricing";

describe("pricing (mirrors SQL triggers)", () => {
  it("matches the SQL integration test scenario", () => {
    // Same numbers as supabase/tests/10_core_flows.sql → grand total 4.465.000
    const totals = computeTotals(
      [
        { quantity: 100, unitPrice: 25_000, discountAmount: 50_000 },
        { quantity: 1.5, unitPrice: 1_000_001, discountAmount: 0 },
      ],
      { discountAmount: 2, additionalCost: 50_000, shippingCost: 25_000, taxRateBp: 1100 },
    );
    expect(totals.lines.map((l) => l.total)).toEqual([2_450_000, 1_500_002]);
    expect(totals.subtotal).toBe(3_950_002);
    expect(totals.taxable).toBe(4_000_000);
    expect(totals.taxAmount).toBe(440_000);
    expect(totals.grandTotal).toBe(4_465_000);
    expect(totals.errors).toEqual([]);
  });

  it("rounds half-up like PostgreSQL round()", () => {
    expect(lineTotal({ quantity: 0.5, unitPrice: 1, discountAmount: 0 }).total).toBe(1);
    expect(lineTotal({ quantity: 0.333, unitPrice: 1000, discountAmount: 0 }).total).toBe(333);
    expect(lineTotal({ quantity: 2.005, unitPrice: 999, discountAmount: 0 }).total).toBe(2003);
  });

  it("shipping is not taxed", () => {
    const t = computeTotals([{ quantity: 1, unitPrice: 100_000, discountAmount: 0 }], { discountAmount: 0, additionalCost: 0, shippingCost: 20_000, taxRateBp: 1100 });
    expect(t.taxAmount).toBe(11_000);
    expect(t.grandTotal).toBe(131_000);
  });

  it("reports invalid discounts", () => {
    expect(computeTotals([{ quantity: 1, unitPrice: 100, discountAmount: 200 }], { discountAmount: 0, additionalCost: 0, shippingCost: 0, taxRateBp: 0 }).errors).toHaveLength(1);
    expect(computeTotals([{ quantity: 1, unitPrice: 100, discountAmount: 0 }], { discountAmount: 101, additionalCost: 0, shippingCost: 0, taxRateBp: 0 }).errors).toHaveLength(1);
  });

  it("rejects more than 3 decimals", () => {
    expect(computeTotals([{ quantity: 1.0001, unitPrice: 100, discountAmount: 0 }], { discountAmount: 0, additionalCost: 0, shippingCost: 0, taxRateBp: 0 }).errors[0]).toMatch(/desimal/);
  });
});

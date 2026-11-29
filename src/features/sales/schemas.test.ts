import { describe, expect, it } from "vitest";
import { orderStatusChangeSchema, paymentSchema, quotationSchema } from "./schemas";

const item = { id: "", productId: "", name: "Tumbler", specification: "", quantity: 10, unit: "pcs", unitPrice: 25000, discountAmount: 0, productionMethod: "internal" as const, requiresDesign: true, notes: "" };
const quotation = {
  id: "", customerId: "6f1a3c8e-2b4d-4f6a-9c1e-1a2b3c4d5e6f", leadId: "", contactName: "", title: "Merch", quotationDate: "2026-11-29", validUntil: "2026-12-13",
  discountAmount: 0, additionalCost: 0, additionalCostLabel: "", shippingCost: 0, taxRatePercent: 11, notes: "", terms: "", assignedTo: "", items: [item],
};

describe("sales schemas", () => {
  it("converts tax percent to basis points", () => {
    expect(quotationSchema.parse(quotation).taxRatePercent).toBe(1100);
  });
  it("rejects empty items, negative money and bad validity", () => {
    expect(quotationSchema.safeParse({ ...quotation, items: [] }).success).toBe(false);
    expect(quotationSchema.safeParse({ ...quotation, items: [{ ...item, unitPrice: -1 }] }).success).toBe(false);
    expect(quotationSchema.safeParse({ ...quotation, items: [{ ...item, unitPrice: 1.5 }] }).success).toBe(false);
    expect(quotationSchema.safeParse({ ...quotation, validUntil: "2026-11-01" }).success).toBe(false);
  });
  it("requires a reason to cancel or hold", () => {
    const id = "6f1a3c8e-2b4d-4f6a-9c1e-1a2b3c4d5e6f";
    expect(orderStatusChangeSchema.safeParse({ orderId: id, status: "cancelled", note: "" }).success).toBe(false);
    expect(orderStatusChangeSchema.safeParse({ orderId: id, status: "in_design", note: "" }).success).toBe(true);
  });
  it("payment amount must be positive and proof path scoped to payments/", () => {
    const base = { orderId: "6f1a3c8e-2b4d-4f6a-9c1e-1a2b3c4d5e6f", paymentType: "down_payment", method: "bank_transfer", amount: 0, paymentDate: "2026-11-29", destinationAccount: "", payerName: "", referenceNo: "", proofPath: "", notes: "" } as const;
    expect(paymentSchema.safeParse(base).success).toBe(false);
    expect(paymentSchema.safeParse({ ...base, amount: 1000, proofPath: "orders/x/../../secret" }).success).toBe(false);
  });
});

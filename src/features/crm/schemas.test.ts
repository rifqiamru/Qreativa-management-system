import { describe, expect, it } from "vitest";
import { customerSchema, leadStageSchema } from "./schemas";

const base = {
  id: "", name: "PT Kopi", customerType: "company" as const, companyName: "", phone: "", whatsapp: "0812-3456-7890", email: "",
  address: "", city: "", province: "", postalCode: "", taxId: "", notes: "", accountManagerId: "",
};

describe("crm schemas", () => {
  it("normalizes empty strings to null", () => {
    const v = customerSchema.parse(base);
    expect(v.email).toBeNull();
    expect(v.id).toBeNull();
    expect(v.whatsapp).toBe("0812-3456-7890");
  });
  it("validates email, phone and postal code", () => {
    expect(customerSchema.safeParse({ ...base, email: "x" }).success).toBe(false);
    expect(customerSchema.safeParse({ ...base, phone: "abc" }).success).toBe(false);
    expect(customerSchema.safeParse({ ...base, postalCode: "123" }).success).toBe(false);
  });
  it("lost stage needs a reason", () => {
    const id = "6f1a3c8e-2b4d-4f6a-9c1e-1a2b3c4d5e6f";
    expect(leadStageSchema.safeParse({ id, stage: "lost", lostReason: "" }).success).toBe(false);
    expect(leadStageSchema.safeParse({ id, stage: "lost", lostReason: "Harga" }).success).toBe(true);
  });
});

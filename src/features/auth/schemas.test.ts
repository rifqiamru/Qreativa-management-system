import { describe, expect, it } from "vitest";
import { registerSchema, safeNextPath } from "./schemas";

describe("auth schemas", () => {
  it("blocks open redirects", () => {
    expect(safeNextPath("https://evil.test")).toBe("/dashboard");
    expect(safeNextPath("//evil.test")).toBe("/dashboard");
    expect(safeNextPath("/\\evil.test")).toBe("/dashboard");
    expect(safeNextPath("/orders/1")).toBe("/orders/1");
  });
  it("requires a strong, confirmed password", () => {
    expect(registerSchema.safeParse({ fullName: "Rifqi", email: "a@b.co", password: "abcdefgh", confirmPassword: "abcdefgh" }).success).toBe(false);
    expect(registerSchema.safeParse({ fullName: "Rifqi", email: "a@b.co", password: "abcdefg1", confirmPassword: "abcdefg2" }).success).toBe(false);
    expect(registerSchema.safeParse({ fullName: "Rifqi", email: "A@B.co", password: "abcdefg1", confirmPassword: "abcdefg1" }).data?.email).toBe("a@b.co");
  });
});

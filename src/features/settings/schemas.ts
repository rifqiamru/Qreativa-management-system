import { z } from "zod";

const text = (max: number) => z.string().trim().max(max, `Maksimal ${max} karakter`);

export const bankAccountSchema = z.object({
  bank: text(60).min(2, "Nama bank wajib diisi"),
  accountNumber: z.string().trim().regex(/^[0-9 -]{5,30}$/, "Nomor rekening tidak valid"),
  accountName: text(120).min(2, "Atas nama wajib diisi"),
});

export const companyProfileSchema = z.object({
  name: text(120).min(2, "Nama perusahaan wajib diisi"),
  tagline: text(160),
  address: text(500),
  city: text(100),
  phone: text(30),
  whatsapp: text(30),
  email: z.string().trim().refine((v) => v === "" || z.email().safeParse(v).success, "Email tidak valid"),
  website: text(160),
  npwp: text(30),
  bankAccounts: z.array(bankAccountSchema).max(5, "Maksimal 5 rekening"),
});
export type CompanyProfile = z.infer<typeof companyProfileSchema>;

export const salesDefaultsSchema = z.object({
  quotationValidityDays: z.number().int().min(1, "Minimal 1 hari").max(365, "Maksimal 365 hari"),
  defaultTaxPercent: z.number().min(0).max(100),
  quotationTerms: text(4000),
  minDownPaymentPercent: z.number().int().min(0).max(100),
});
export type SalesDefaultsInput = z.infer<typeof salesDefaultsSchema>;

export const documentTypeSchema = z.object({
  docType: z.enum(["customer", "lead", "quotation", "order", "payment"]),
  prefix: z.string().trim().toUpperCase().regex(/^[A-Z0-9]{1,10}$/, "1-10 huruf kapital/angka"),
  code: z.string().trim().toUpperCase().regex(/^[A-Z0-9]{1,10}$/, "1-10 huruf kapital/angka"),
  padding: z.number().int().min(3, "Minimal 3 digit").max(10, "Maksimal 10 digit"),
  yearlyReset: z.boolean(),
});

/** Parses the stored JSON (snake_case) into the form shape, tolerating missing keys. */
export function parseCompanyProfile(value: unknown): CompanyProfile {
  const v = (value ?? {}) as Record<string, unknown>;
  const s = (k: string) => (typeof v[k] === "string" ? (v[k] as string) : "");
  const accounts = Array.isArray(v.bank_accounts) ? v.bank_accounts : [];
  return {
    name: s("name") || "Qreativa",
    tagline: s("tagline"),
    address: s("address"),
    city: s("city"),
    phone: s("phone"),
    whatsapp: s("whatsapp"),
    email: s("email"),
    website: s("website"),
    npwp: s("npwp"),
    bankAccounts: accounts
      .map((a) => (a ?? {}) as Record<string, unknown>)
      .map((a) => ({ bank: String(a.bank ?? ""), accountNumber: String(a.account_number ?? ""), accountName: String(a.account_name ?? "") })),
  };
}

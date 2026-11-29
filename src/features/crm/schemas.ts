import { z } from "zod";
import { optDateTimeLocal, optDate, optEmail, optPhone, optPostal, optText, optUuid, quantity, reqText, rupiah } from "@/lib/validation";

const customerTypes = ["individual", "company", "government", "education", "organization", "reseller", "other"] as const;
const leadStages = ["new", "contacted", "qualified", "quotation", "won", "lost"] as const;
const leadSources = ["whatsapp", "instagram", "facebook", "tiktok", "website", "marketplace", "referral", "walk_in", "event", "repeat_order", "other"] as const;
const communicationTypes = ["call", "whatsapp", "email", "meeting", "visit", "note"] as const;

export const customerSchema = z.object({
  id: optUuid,
  name: reqText("Nama", 2, 200),
  customerType: z.enum(customerTypes),
  companyName: optText(200),
  phone: optPhone,
  whatsapp: optPhone,
  email: optEmail,
  address: optText(500),
  city: optText(100),
  province: optText(100),
  postalCode: optPostal,
  taxId: optText(30),
  notes: optText(2000),
  accountManagerId: optUuid,
});
export type CustomerFormInput = z.input<typeof customerSchema>;
export type CustomerValues = z.output<typeof customerSchema>;

export const contactSchema = z.object({
  id: optUuid,
  customerId: z.uuid(),
  name: reqText("Nama kontak", 2, 120),
  position: optText(80),
  phone: optPhone,
  whatsapp: optPhone,
  email: optEmail,
  isPrimary: z.boolean(),
  notes: optText(500),
});
export type ContactFormInput = z.input<typeof contactSchema>;
export type ContactValues = z.output<typeof contactSchema>;

export const addressSchema = z.object({
  id: optUuid,
  customerId: z.uuid(),
  label: reqText("Label", 2, 60),
  recipientName: optText(120),
  phone: optPhone,
  address: reqText("Alamat", 5, 500),
  city: optText(100),
  province: optText(100),
  postalCode: optPostal,
  isDefault: z.boolean(),
});
export type AddressFormInput = z.input<typeof addressSchema>;
export type AddressValues = z.output<typeof addressSchema>;

export const customerActivitySchema = z.object({
  customerId: z.uuid(),
  activityType: z.enum(communicationTypes),
  summary: reqText("Ringkasan", 2, 2000),
  occurredAt: optDateTimeLocal,
});
export type CustomerActivityFormInput = z.input<typeof customerActivitySchema>;

export const leadSchema = z.object({
  id: optUuid,
  name: reqText("Nama kontak", 2, 200),
  companyName: optText(200),
  customerType: z.enum(customerTypes),
  phone: optPhone,
  whatsapp: optPhone,
  email: optEmail,
  source: z.enum(leadSources),
  needs: optText(2000),
  estimatedBudget: rupiah("Estimasi anggaran").nullable(),
  estimatedQuantity: quantity.nullable(),
  targetDate: optDate,
  assignedTo: optUuid,
  nextFollowUpAt: optDateTimeLocal,
  notes: optText(2000),
});
export type LeadFormInput = z.input<typeof leadSchema>;
export type LeadValues = z.output<typeof leadSchema>;

export const leadStageSchema = z
  .object({ id: z.uuid(), stage: z.enum(leadStages), lostReason: optText(500) })
  .refine((v) => v.stage !== "lost" || (v.lostReason?.length ?? 0) >= 3, { path: ["lostReason"], message: "Alasan kalah wajib diisi" });

export const leadActivitySchema = z.object({
  leadId: z.uuid(),
  activityType: z.enum(communicationTypes),
  summary: reqText("Ringkasan", 2, 2000),
  occurredAt: optDateTimeLocal,
  nextFollowUpAt: optDateTimeLocal,
});
export type LeadActivityFormInput = z.input<typeof leadActivitySchema>;
export type LeadActivityValues = z.output<typeof leadActivitySchema>;

export const convertLeadSchema = z.object({ leadId: z.uuid(), customerId: optUuid });

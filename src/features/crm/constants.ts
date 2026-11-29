import type { BadgeVariant } from "@/components/ui/badge";
import type { Enums } from "@/types/database";

export type CustomerType = Enums<"customer_type">;
export type LeadStage = Enums<"lead_stage">;
export type LeadSource = Enums<"lead_source">;
export type CommunicationType = Enums<"communication_type">;

export const CUSTOMER_TYPES: readonly { value: CustomerType; label: string }[] = [
  { value: "individual", label: "Individu" },
  { value: "company", label: "Perusahaan" },
  { value: "government", label: "Instansi pemerintah" },
  { value: "education", label: "Sekolah / kampus" },
  { value: "organization", label: "Organisasi" },
  { value: "reseller", label: "Reseller" },
  { value: "other", label: "Lainnya" },
];

export const LEAD_STAGES: readonly { value: LeadStage; label: string; variant: BadgeVariant }[] = [
  { value: "new", label: "New", variant: "info" },
  { value: "contacted", label: "Contacted", variant: "secondary" },
  { value: "qualified", label: "Qualified", variant: "teal" },
  { value: "quotation", label: "Quotation", variant: "warning" },
  { value: "won", label: "Won", variant: "success" },
  { value: "lost", label: "Lost", variant: "destructive" },
];

export const LEAD_SOURCES: readonly { value: LeadSource; label: string }[] = [
  { value: "whatsapp", label: "WhatsApp" },
  { value: "instagram", label: "Instagram" },
  { value: "facebook", label: "Facebook" },
  { value: "tiktok", label: "TikTok" },
  { value: "website", label: "Website" },
  { value: "marketplace", label: "Marketplace" },
  { value: "referral", label: "Referensi" },
  { value: "walk_in", label: "Datang langsung" },
  { value: "event", label: "Event / pameran" },
  { value: "repeat_order", label: "Repeat order" },
  { value: "other", label: "Lainnya" },
];

export const COMMUNICATION_TYPES: readonly { value: Exclude<CommunicationType, "stage_change">; label: string }[] = [
  { value: "whatsapp", label: "WhatsApp" },
  { value: "call", label: "Telepon" },
  { value: "email", label: "Email" },
  { value: "meeting", label: "Meeting" },
  { value: "visit", label: "Kunjungan" },
  { value: "note", label: "Catatan" },
];

export function labelOf<T extends string>(list: readonly { value: T; label: string }[], value: T | null | undefined): string {
  return list.find((i) => i.value === value)?.label ?? (value ?? "—");
}
export function stageMeta(stage: LeadStage) {
  return LEAD_STAGES.find((s) => s.value === stage) ?? LEAD_STAGES[0]!;
}
export function communicationLabel(type: CommunicationType): string {
  return type === "stage_change" ? "Perubahan tahap" : labelOf(COMMUNICATION_TYPES, type);
}

/** wa.me link for an Indonesian number ("0812…" → "62812…"). */
export function whatsappLink(phone: string | null | undefined): string | null {
  if (!phone) return null;
  let digits = phone.replace(/[^0-9]/g, "");
  if (digits.startsWith("0")) digits = `62${digits.slice(1)}`;
  return digits.length >= 8 ? `https://wa.me/${digits}` : null;
}

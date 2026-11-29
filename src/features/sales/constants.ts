import type { BadgeVariant } from "@/components/ui/badge";
import type { Enums } from "@/types/database";

export type QuotationStatus = Enums<"quotation_status">;
export type OrderStatus = Enums<"order_status">;
export type ProductionMethod = Enums<"production_method">;
export type CostKind = Enums<"cost_kind">;
export type CostCategory = Enums<"cost_category">;
export type PaymentStatus = Enums<"payment_status">;
export type PaymentType = Enums<"payment_type">;
export type PaymentMethod = Enums<"payment_method">;
export type AttachmentCategory = Enums<"attachment_category">;

interface Meta<T extends string> {
  value: T;
  label: string;
  variant: BadgeVariant;
}

export const QUOTATION_STATUSES: readonly Meta<QuotationStatus>[] = [
  { value: "draft", label: "Draft", variant: "secondary" },
  { value: "sent", label: "Terkirim", variant: "info" },
  { value: "approved", label: "Disetujui", variant: "success" },
  { value: "rejected", label: "Ditolak", variant: "destructive" },
  { value: "converted", label: "Jadi pesanan", variant: "teal" },
];

/** Main workflow order: Lead → Quotation → Approval → DP → Confirmed → Design → … → Completed. */
export const ORDER_STATUSES: readonly Meta<OrderStatus>[] = [
  { value: "draft", label: "Draft", variant: "secondary" },
  { value: "awaiting_payment", label: "Menunggu DP", variant: "warning" },
  { value: "confirmed", label: "Dikonfirmasi", variant: "info" },
  { value: "in_design", label: "Desain", variant: "default" },
  { value: "design_approval", label: "Approval desain", variant: "default" },
  { value: "in_production", label: "Produksi", variant: "teal" },
  { value: "quality_control", label: "Quality control", variant: "teal" },
  { value: "ready", label: "Siap kirim", variant: "success" },
  { value: "in_delivery", label: "Dikirim", variant: "success" },
  { value: "completed", label: "Selesai", variant: "success" },
  { value: "on_hold", label: "Ditahan", variant: "warning" },
  { value: "cancelled", label: "Dibatalkan", variant: "destructive" },
];

/**
 * Allowed transitions. MUST mirror app.order_next_statuses() in
 * supabase/migrations/…_sales_functions.sql (a unit test enforces parity).
 * `on_hold` can only resume to the status it was held from (or be cancelled).
 */
export const ORDER_TRANSITIONS: Record<OrderStatus, readonly OrderStatus[]> = {
  draft: ["awaiting_payment", "cancelled"],
  awaiting_payment: ["confirmed", "on_hold", "cancelled"],
  confirmed: ["in_design", "in_production", "on_hold", "cancelled"],
  in_design: ["design_approval", "on_hold", "cancelled"],
  design_approval: ["in_design", "in_production", "on_hold", "cancelled"],
  in_production: ["quality_control", "on_hold", "cancelled"],
  quality_control: ["in_production", "ready", "on_hold", "cancelled"],
  ready: ["in_delivery", "completed", "on_hold", "cancelled"],
  in_delivery: ["ready", "completed"],
  completed: [],
  on_hold: [],
  cancelled: [],
};

export const QUOTATION_TRANSITIONS: Record<QuotationStatus, readonly QuotationStatus[]> = {
  draft: ["sent", "approved", "rejected"],
  sent: ["draft", "approved", "rejected"],
  rejected: ["draft"],
  approved: [],
  converted: [],
};

export function nextOrderStatuses(status: OrderStatus, holdFrom: OrderStatus | null): OrderStatus[] {
  if (status === "on_hold") return holdFrom ? [holdFrom, "cancelled"] : ["cancelled"];
  return [...ORDER_TRANSITIONS[status]];
}

/** Statuses in which items and money fields can still be edited (mirrors app.order_items_editable). */
export const ORDER_EDITABLE_STATUSES: readonly OrderStatus[] = ["draft", "awaiting_payment", "confirmed", "in_design", "design_approval"];

export const PRODUCTION_METHODS: readonly { value: ProductionMethod; label: string }[] = [
  { value: "internal", label: "Internal" },
  { value: "vendor", label: "Vendor" },
  { value: "hybrid", label: "Hybrid" },
];

export const COST_CATEGORIES: readonly { value: CostCategory; label: string }[] = [
  { value: "material", label: "Bahan baku" },
  { value: "vendor", label: "Jasa vendor" },
  { value: "labor", label: "Tenaga kerja" },
  { value: "production", label: "Biaya produksi" },
  { value: "packaging", label: "Kemasan" },
  { value: "transport", label: "Transportasi" },
  { value: "other", label: "Lainnya" },
];

export const PAYMENT_STATUSES: readonly Meta<PaymentStatus>[] = [
  { value: "pending", label: "Pending", variant: "warning" },
  { value: "verified", label: "Terverifikasi", variant: "success" },
  { value: "rejected", label: "Ditolak", variant: "destructive" },
  { value: "refunded", label: "Refund", variant: "secondary" },
];

export const PAYMENT_TYPES: readonly { value: PaymentType; label: string }[] = [
  { value: "down_payment", label: "Uang muka (DP)" },
  { value: "installment", label: "Cicilan" },
  { value: "settlement", label: "Pelunasan" },
  { value: "full_payment", label: "Bayar penuh" },
];

export const PAYMENT_METHODS: readonly { value: PaymentMethod; label: string }[] = [
  { value: "bank_transfer", label: "Transfer bank" },
  { value: "cash", label: "Tunai" },
  { value: "qris", label: "QRIS" },
  { value: "e_wallet", label: "E-wallet" },
  { value: "card", label: "Kartu debit/kredit" },
  { value: "other", label: "Lainnya" },
];

export const ATTACHMENT_CATEGORIES: readonly { value: AttachmentCategory; label: string }[] = [
  { value: "brief", label: "Brief" },
  { value: "reference", label: "Referensi" },
  { value: "purchase_order", label: "PO pelanggan" },
  { value: "contract", label: "Kontrak / SPK" },
  { value: "invoice", label: "Invoice" },
  { value: "other", label: "Lainnya" },
];

export function metaOf<T extends string>(list: readonly Meta<T>[], value: T): Meta<T> {
  return list.find((m) => m.value === value) ?? { value, label: value, variant: "secondary" };
}

export function paymentProgress(grandTotal: number, paid: number): "unpaid" | "partial" | "paid" {
  if (paid <= 0) return "unpaid";
  return paid >= grandTotal ? "paid" : "partial";
}

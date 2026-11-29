import { z } from "zod";
import { isoDate, optDate, optText, optUuid, percentBp, positiveRupiah, quantity, reqText, rupiah } from "@/lib/validation";

const productionMethods = ["internal", "vendor", "hybrid"] as const;

export const itemSchema = z.object({
  id: optUuid,
  productId: optUuid,
  name: reqText("Nama item", 2, 200),
  specification: optText(4000),
  quantity,
  unit: reqText("Satuan", 1, 20),
  unitPrice: rupiah("Harga satuan"),
  discountAmount: rupiah("Diskon item"),
  productionMethod: z.enum(productionMethods),
  requiresDesign: z.boolean(),
  notes: optText(2000),
});
export type ItemFormInput = z.input<typeof itemSchema>;

const charges = {
  discountAmount: rupiah("Diskon"),
  additionalCost: rupiah("Biaya tambahan"),
  additionalCostLabel: optText(80),
  shippingCost: rupiah("Ongkos kirim"),
  taxRatePercent: percentBp,
};

export const quotationSchema = z
  .object({
    id: optUuid,
    customerId: z.uuid("Pilih pelanggan"),
    leadId: optUuid,
    contactName: optText(120),
    title: reqText("Judul / nama proyek", 2, 200),
    quotationDate: isoDate,
    validUntil: isoDate,
    ...charges,
    notes: optText(4000),
    terms: optText(4000),
    assignedTo: optUuid,
    items: z.array(itemSchema).min(1, "Tambahkan minimal satu item").max(200, "Maksimal 200 item"),
  })
  .refine((v) => v.validUntil >= v.quotationDate, { path: ["validUntil"], message: "Masa berlaku tidak boleh sebelum tanggal quotation" });
export type QuotationFormInput = z.input<typeof quotationSchema>;
export type QuotationValues = z.output<typeof quotationSchema>;

export const orderSchema = z
  .object({
    id: optUuid,
    customerId: z.uuid("Pilih pelanggan"),
    title: reqText("Judul pesanan", 2, 200),
    orderDate: isoDate,
    deadline: optDate,
    ...charges,
    shippingAddress: optText(1000),
    customerNotes: optText(4000),
    internalNotes: optText(4000),
    assignedTo: optUuid,
    items: z.array(itemSchema).min(1, "Tambahkan minimal satu item").max(200, "Maksimal 200 item"),
  })
  .refine((v) => !v.deadline || v.deadline >= v.orderDate, { path: ["deadline"], message: "Deadline tidak boleh sebelum tanggal pesanan" });
export type OrderFormInput = z.input<typeof orderSchema>;
export type OrderValues = z.output<typeof orderSchema>;

const orderStatuses = [
  "draft", "awaiting_payment", "confirmed", "in_design", "design_approval", "in_production", "quality_control", "ready", "in_delivery", "completed", "on_hold", "cancelled",
] as const;
export const orderStatusChangeSchema = z
  .object({ orderId: z.uuid(), status: z.enum(orderStatuses), note: optText(1000) })
  .refine((v) => !["cancelled", "on_hold"].includes(v.status) || (v.note?.length ?? 0) >= 3, { path: ["note"], message: "Alasan wajib diisi" });

export const quotationStatusChangeSchema = z
  .object({ quotationId: z.uuid(), status: z.enum(["draft", "sent", "approved", "rejected"]), note: optText(1000) })
  .refine((v) => v.status !== "rejected" || (v.note?.length ?? 0) >= 3, { path: ["note"], message: "Alasan penolakan wajib diisi" });

export const convertQuotationSchema = z.object({ quotationId: z.uuid(), orderDate: isoDate, deadline: optDate });

export const paymentSchema = z.object({
  orderId: z.uuid(),
  paymentType: z.enum(["down_payment", "installment", "settlement", "full_payment"]),
  method: z.enum(["bank_transfer", "cash", "qris", "e_wallet", "card", "other"]),
  amount: positiveRupiah("Nominal pembayaran"),
  paymentDate: isoDate,
  destinationAccount: optText(120),
  payerName: optText(120),
  referenceNo: optText(80),
  proofPath: z
    .string()
    .trim()
    .refine((v) => v === "" || /^payments\/[0-9a-f-]{36}\/[A-Za-z0-9._-]+$/.test(v), "Bukti pembayaran tidak valid")
    .transform((v) => (v === "" ? null : v)),
  notes: optText(1000),
});
export type PaymentFormInput = z.input<typeof paymentSchema>;
export type PaymentValues = z.output<typeof paymentSchema>;

export const paymentDecisionSchema = z.object({ paymentId: z.uuid(), note: optText(500) });
export const paymentReasonSchema = z.object({ paymentId: z.uuid(), reason: reqText("Alasan", 3, 500) });

export const costSchema = z.object({
  id: optUuid,
  orderId: z.uuid(),
  orderItemId: optUuid,
  kind: z.enum(["estimate", "actual"]),
  category: z.enum(["material", "vendor", "labor", "production", "packaging", "transport", "other"]),
  description: reqText("Keterangan", 2, 200),
  quantity,
  unitCost: rupiah("Biaya satuan"),
  incurredOn: isoDate,
  notes: optText(1000),
});
export type CostFormInput = z.input<typeof costSchema>;
export type CostValues = z.output<typeof costSchema>;

export const attachmentSchema = z.object({
  orderId: z.uuid(),
  category: z.enum(["brief", "reference", "purchase_order", "contract", "invoice", "other"]),
  filePath: z.string().regex(/^orders\/[0-9a-f-]{36}\/[A-Za-z0-9._-]+$/, "Path file tidak valid"),
  fileName: reqText("Nama file", 1, 200),
  mimeType: z.string().min(3).max(120),
  sizeBytes: z.number().int().positive().max(20 * 1024 * 1024),
  description: optText(500),
});

/** Converts validated items to the snake_case payload expected by save_quotation/save_order. */
export function itemsPayload(items: z.output<typeof itemSchema>[]) {
  return items.map((i) => ({
    id: i.id,
    product_id: i.productId,
    name: i.name,
    specification: i.specification,
    quantity: i.quantity,
    unit: i.unit,
    unit_price: i.unitPrice,
    discount_amount: i.discountAmount,
    production_method: i.productionMethod,
    requires_design: i.requiresDesign,
    notes: i.notes,
  }));
}

"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAction } from "@/lib/auth/session";
import { ActionError } from "@/lib/actions/errors";
import { check, parseInput, runAction, type ActionResult } from "@/lib/actions/result";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { Json } from "@/types/database";
import {
  attachmentSchema,
  convertQuotationSchema,
  costSchema,
  itemsPayload,
  orderSchema,
  orderStatusChangeSchema,
  paymentDecisionSchema,
  paymentReasonSchema,
  paymentSchema,
  quotationSchema,
  quotationStatusChangeSchema,
} from "./schemas";

const idSchema = z.uuid();

function revalidateOrder(id: string) {
  revalidatePath("/orders");
  revalidatePath(`/orders/${id}`);
  revalidatePath("/dashboard");
  revalidatePath("/payments");
}

// ------------------------------------------------------------- quotations
export async function saveQuotationAction(input: unknown): Promise<ActionResult<{ id: string }>> {
  return runAction(async () => {
    await requireAction("quotations.manage");
    const v = parseInput(quotationSchema, input);
    const supabase = await createSupabaseServerClient();
    const payload = {
      id: v.id,
      customer_id: v.customerId,
      lead_id: v.leadId,
      contact_name: v.contactName,
      title: v.title,
      quotation_date: v.quotationDate,
      valid_until: v.validUntil,
      discount_amount: v.discountAmount,
      additional_cost: v.additionalCost,
      additional_cost_label: v.additionalCostLabel,
      shipping_cost: v.shippingCost,
      tax_rate_bp: v.taxRatePercent,
      notes: v.notes,
      terms: v.terms,
      assigned_to: v.assignedTo,
      items: itemsPayload(v.items),
    } satisfies Json;
    const id = check(await supabase.rpc("save_quotation", { p_payload: payload }));
    revalidatePath("/quotations");
    revalidatePath(`/quotations/${id}`);
    return { id };
  }, "Quotation disimpan");
}

export async function setQuotationStatusAction(input: unknown): Promise<ActionResult> {
  return runAction(async () => {
    const v = parseInput(quotationStatusChangeSchema, input);
    await requireAction(v.status === "approved" || v.status === "rejected" ? "quotations.approve" : "quotations.manage");
    const supabase = await createSupabaseServerClient();
    check(await supabase.rpc("set_quotation_status", { p_id: v.quotationId, p_status: v.status, p_note: v.note ?? undefined }));
    revalidatePath("/quotations");
    revalidatePath(`/quotations/${v.quotationId}`);
    revalidatePath("/leads");
    return null;
  }, "Status quotation diperbarui");
}

export async function convertQuotationAction(input: unknown): Promise<ActionResult<{ orderId: string }>> {
  return runAction(async () => {
    await requireAction("orders.manage");
    const v = parseInput(convertQuotationSchema, input);
    const supabase = await createSupabaseServerClient();
    const orderId = check(
      await supabase.rpc("convert_quotation_to_order", { p_quotation_id: v.quotationId, p_order_date: v.orderDate, p_deadline: v.deadline ?? undefined }),
    );
    revalidatePath(`/quotations/${v.quotationId}`);
    revalidateOrder(orderId);
    return { orderId };
  }, "Pesanan dibuat dari quotation");
}

export async function deleteQuotationAction(id: unknown): Promise<ActionResult> {
  return runAction(async () => {
    await requireAction("quotations.manage");
    const supabase = await createSupabaseServerClient();
    const rows = check(await supabase.from("quotations").delete().eq("id", parseInput(idSchema, id)).select("id"));
    if (rows.length === 0) throw new ActionError("Quotation tidak ditemukan", "not_found");
    revalidatePath("/quotations");
    return null;
  }, "Quotation draft dihapus");
}

// ----------------------------------------------------------------- orders
export async function saveOrderAction(input: unknown): Promise<ActionResult<{ id: string }>> {
  return runAction(async () => {
    await requireAction("orders.manage");
    const v = parseInput(orderSchema, input);
    const supabase = await createSupabaseServerClient();
    const payload = {
      id: v.id,
      customer_id: v.customerId,
      title: v.title,
      order_date: v.orderDate,
      deadline: v.deadline,
      discount_amount: v.discountAmount,
      additional_cost: v.additionalCost,
      additional_cost_label: v.additionalCostLabel,
      shipping_cost: v.shippingCost,
      tax_rate_bp: v.taxRatePercent,
      shipping_address: v.shippingAddress,
      customer_notes: v.customerNotes,
      internal_notes: v.internalNotes,
      assigned_to: v.assignedTo,
      items: itemsPayload(v.items),
    } satisfies Json;
    const id = check(await supabase.rpc("save_order", { p_payload: payload }));
    revalidateOrder(id);
    return { id };
  }, "Pesanan disimpan");
}

export async function changeOrderStatusAction(input: unknown): Promise<ActionResult> {
  return runAction(async () => {
    const v = parseInput(orderStatusChangeSchema, input);
    await requireAction(v.status === "cancelled" ? "orders.cancel" : "orders.status");
    const supabase = await createSupabaseServerClient();
    check(await supabase.rpc("change_order_status", { p_id: v.orderId, p_status: v.status, p_note: v.note ?? undefined }));
    revalidateOrder(v.orderId);
    return null;
  }, "Status pesanan diperbarui");
}

export async function deleteOrderAction(id: unknown): Promise<ActionResult> {
  return runAction(async () => {
    await requireAction("orders.manage");
    const supabase = await createSupabaseServerClient();
    const rows = check(await supabase.from("orders").delete().eq("id", parseInput(idSchema, id)).select("id"));
    if (rows.length === 0) throw new ActionError("Pesanan tidak ditemukan", "not_found");
    revalidatePath("/orders");
    return null;
  }, "Pesanan draft dihapus");
}

// ------------------------------------------------------------ order costs
export async function saveCostAction(input: unknown): Promise<ActionResult> {
  return runAction(async () => {
    await requireAction("costs.manage");
    const v = parseInput(costSchema, input);
    const supabase = await createSupabaseServerClient();
    const row = {
      order_id: v.orderId,
      order_item_id: v.orderItemId,
      kind: v.kind,
      category: v.category,
      description: v.description,
      quantity: v.quantity,
      unit_cost: v.unitCost,
      incurred_on: v.incurredOn,
      notes: v.notes,
    };
    if (v.id) check(await supabase.from("order_costs").update(row).eq("id", v.id).eq("order_id", v.orderId).select("id").single());
    else check(await supabase.from("order_costs").insert(row));
    revalidateOrder(v.orderId);
    return null;
  }, "Biaya disimpan");
}

export async function deleteCostAction(id: unknown, orderId: unknown): Promise<ActionResult> {
  return runAction(async () => {
    await requireAction("costs.manage");
    const oid = parseInput(idSchema, orderId);
    const supabase = await createSupabaseServerClient();
    check(await supabase.from("order_costs").delete().eq("id", parseInput(idSchema, id)).eq("order_id", oid));
    revalidateOrder(oid);
    return null;
  }, "Biaya dihapus");
}

// ------------------------------------------------------------ attachments
export async function addAttachmentAction(input: unknown): Promise<ActionResult> {
  return runAction(async () => {
    const session = await requireAction("orders.manage");
    const v = parseInput(attachmentSchema, input);
    if (!v.filePath.startsWith(`orders/${v.orderId}/`)) throw new ActionError("File tidak sesuai dengan pesanan", "validation");
    const supabase = await createSupabaseServerClient();
    check(
      await supabase.from("order_attachments").insert({
        order_id: v.orderId,
        category: v.category,
        file_path: v.filePath,
        file_name: v.fileName,
        mime_type: v.mimeType,
        size_bytes: v.sizeBytes,
        description: v.description,
        uploaded_by: session.userId,
      }),
    );
    revalidatePath(`/orders/${v.orderId}`);
    return null;
  }, "Lampiran ditambahkan");
}

export async function deleteAttachmentAction(id: unknown, orderId: unknown): Promise<ActionResult> {
  return runAction(async () => {
    await requireAction("orders.manage");
    const oid = parseInput(idSchema, orderId);
    const supabase = await createSupabaseServerClient();
    const rows = check(await supabase.from("order_attachments").delete().eq("id", parseInput(idSchema, id)).eq("order_id", oid).select("file_path"));
    const path = rows[0]?.file_path;
    if (path) await supabase.storage.from("qms-files").remove([path]);
    revalidatePath(`/orders/${oid}`);
    return null;
  }, "Lampiran dihapus");
}

// --------------------------------------------------------------- payments
export async function recordPaymentAction(input: unknown): Promise<ActionResult<{ id: string }>> {
  return runAction(async () => {
    await requireAction("payments.create");
    const v = parseInput(paymentSchema, input);
    if (v.proofPath && !v.proofPath.startsWith(`payments/${v.orderId}/`)) throw new ActionError("Bukti pembayaran tidak sesuai dengan pesanan", "validation");
    const supabase = await createSupabaseServerClient();
    const order = check<{ customer_id: string }>(await supabase.from("orders").select("customer_id").eq("id", v.orderId).single());
    const saved = check<{ id: string }>(
      await supabase
        .from("payments")
        .insert({
          order_id: v.orderId,
          customer_id: order.customer_id, // the database re-derives it from the order
          payment_type: v.paymentType,
          method: v.method,
          amount: v.amount,
          payment_date: v.paymentDate,
          destination_account: v.destinationAccount,
          payer_name: v.payerName,
          reference_no: v.referenceNo,
          proof_path: v.proofPath,
          notes: v.notes,
        })
        .select("id")
        .single(),
    );
    revalidateOrder(v.orderId);
    return { id: saved.id };
  }, "Pembayaran dicatat (menunggu verifikasi)");
}

async function paymentOrderId(supabase: Awaited<ReturnType<typeof createSupabaseServerClient>>, paymentId: string) {
  const { data } = await supabase.from("payments").select("order_id").eq("id", paymentId).maybeSingle();
  return data?.order_id ?? null;
}

export async function verifyPaymentAction(input: unknown): Promise<ActionResult> {
  return runAction(async () => {
    await requireAction("payments.verify");
    const v = parseInput(paymentDecisionSchema, input);
    const supabase = await createSupabaseServerClient();
    check(await supabase.rpc("verify_payment", { p_id: v.paymentId, p_note: v.note ?? undefined }));
    const orderId = await paymentOrderId(supabase, v.paymentId);
    if (orderId) revalidateOrder(orderId);
    return null;
  }, "Pembayaran terverifikasi");
}

export async function rejectPaymentAction(input: unknown): Promise<ActionResult> {
  return runAction(async () => {
    await requireAction("payments.verify");
    const v = parseInput(paymentReasonSchema, input);
    const supabase = await createSupabaseServerClient();
    check(await supabase.rpc("reject_payment", { p_id: v.paymentId, p_reason: v.reason }));
    const orderId = await paymentOrderId(supabase, v.paymentId);
    if (orderId) revalidateOrder(orderId);
    return null;
  }, "Pembayaran ditolak");
}

export async function refundPaymentAction(input: unknown): Promise<ActionResult> {
  return runAction(async () => {
    await requireAction("payments.refund");
    const v = parseInput(paymentReasonSchema, input);
    const supabase = await createSupabaseServerClient();
    check(await supabase.rpc("refund_payment", { p_id: v.paymentId, p_reason: v.reason }));
    const orderId = await paymentOrderId(supabase, v.paymentId);
    if (orderId) revalidateOrder(orderId);
    return null;
  }, "Pembayaran direfund");
}

import "server-only";
import { notFound } from "next/navigation";
import { can } from "@/lib/permissions";
import type { Session } from "@/lib/auth/session";
import { check } from "@/lib/actions/result";
import { dateParam, enumParam, firstParam, pageRange, parseListQuery, searchFilter, type SearchParams } from "@/lib/list-params";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { todayInTz } from "@/lib/utils/dates";
import type { OrderStatus, PaymentStatus, QuotationStatus } from "./constants";

const QUOTATION_STATUS_VALUES = ["draft", "sent", "approved", "rejected", "converted"] as const;
const ORDER_STATUS_VALUES = [
  "draft", "awaiting_payment", "confirmed", "in_design", "design_approval", "in_production", "quality_control", "ready", "in_delivery", "completed", "on_hold", "cancelled",
] as const;
const PAYMENT_STATUS_VALUES = ["pending", "verified", "rejected", "refunded"] as const;
const PAYMENT_METHOD_VALUES = ["bank_transfer", "cash", "qris", "e_wallet", "card", "other"] as const;

export const QUOTATION_SORTABLE = ["quotation_date", "number", "valid_until", "grand_total", "created_at"] as const;
export const ORDER_SORTABLE = ["order_date", "number", "deadline", "grand_total", "balance_due", "created_at"] as const;
export const PAYMENT_SORTABLE = ["payment_date", "number", "amount", "created_at"] as const;

// ------------------------------------------------------------ quotations
export async function listQuotations(sp: SearchParams) {
  const query = parseListQuery(sp, { sortable: QUOTATION_SORTABLE, defaultSort: "quotation_date" });
  const status = enumParam(sp, "status", QUOTATION_STATUS_VALUES);
  const from = dateParam(sp, "from");
  const to = dateParam(sp, "to");
  const supabase = await createSupabaseServerClient();
  let q = supabase
    .from("quotations")
    .select("id, number, title, status, quotation_date, valid_until, grand_total, customers(id, name), assignee:profiles!quotations_assigned_to_fkey(full_name)", { count: "exact" });
  if (status) q = q.eq("status", status);
  if (from) q = q.gte("quotation_date", from);
  if (to) q = q.lte("quotation_date", to);
  if (firstParam(sp.expired) === "1") q = q.in("status", ["draft", "sent"]).lt("valid_until", todayInTz());
  const filter = searchFilter(query.q, ["number", "title", "contact_name"]);
  if (filter) q = q.or(filter);
  const [a, b] = pageRange(query);
  const { data, count, error } = await q.order(query.sort, { ascending: query.dir === "asc" }).order("created_at", { ascending: false }).range(a, b);
  if (error) throw error;
  const today = todayInTz();
  const rows = (data ?? []).map((r) => ({
    id: r.id,
    number: r.number,
    title: r.title,
    status: r.status as QuotationStatus,
    expired: (r.status === "draft" || r.status === "sent") && r.valid_until < today,
    quotationDate: r.quotation_date,
    validUntil: r.valid_until,
    grandTotal: r.grand_total,
    customer: r.customers?.name ?? "—",
    assignee: r.assignee?.full_name ?? null,
  }));
  return { rows, total: count ?? 0, query };
}
export type QuotationRow = Awaited<ReturnType<typeof listQuotations>>["rows"][number];

export async function getQuotation(id: string) {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("quotations")
    .select(
      "*, quotation_items(*), customers(id, number, name, company_name, address, city, province, whatsapp, email), leads(id, number, name), assignee:profiles!quotations_assigned_to_fkey(full_name, email, phone), decider:profiles!quotations_decided_by_fkey(full_name), orders!orders_quotation_id_fkey(id, number)",
    )
    .eq("id", id)
    .maybeSingle();
  if (error) throw error;
  if (!data) notFound();
  const items = [...data.quotation_items].sort((a, b) => a.sort_order - b.sort_order);
  return { ...data, quotation_items: items, expired: (data.status === "draft" || data.status === "sent") && data.valid_until < todayInTz() };
}
export type QuotationDetail = Awaited<ReturnType<typeof getQuotation>>;

// ---------------------------------------------------------------- orders
export async function listOrders(sp: SearchParams) {
  const query = parseListQuery(sp, { sortable: ORDER_SORTABLE, defaultSort: "order_date" });
  const status = enumParam(sp, "status", ORDER_STATUS_VALUES);
  const from = dateParam(sp, "from");
  const to = dateParam(sp, "to");
  const view = firstParam(sp.view);
  const today = todayInTz();
  const supabase = await createSupabaseServerClient();
  let q = supabase
    .from("orders")
    .select("id, number, title, status, order_date, deadline, grand_total, paid_amount, balance_due, customers(id, name), assignee:profiles!orders_assigned_to_fkey(full_name)", { count: "exact" });
  if (status) q = q.eq("status", status);
  if (from) q = q.gte("order_date", from);
  if (to) q = q.lte("order_date", to);
  if (view === "active") q = q.not("status", "in", "(completed,cancelled)");
  if (view === "overdue") q = q.not("status", "in", "(completed,cancelled,draft)").lt("deadline", today);
  if (view === "unpaid") q = q.not("status", "in", "(draft,cancelled)").gt("balance_due", 0);
  const filter = searchFilter(query.q, ["number", "title"]);
  if (filter) q = q.or(filter);
  const [a, b] = pageRange(query);
  const { data, count, error } = await q.order(query.sort, { ascending: query.dir === "asc", nullsFirst: false }).order("created_at", { ascending: false }).range(a, b);
  if (error) throw error;
  const rows = (data ?? []).map((r) => ({
    id: r.id,
    number: r.number,
    title: r.title,
    status: r.status as OrderStatus,
    orderDate: r.order_date,
    deadline: r.deadline,
    overdue: Boolean(r.deadline && r.deadline < today && !["completed", "cancelled", "draft"].includes(r.status)),
    grandTotal: r.grand_total,
    paidAmount: r.paid_amount,
    balanceDue: r.balance_due ?? 0,
    customer: r.customers?.name ?? "—",
    assignee: r.assignee?.full_name ?? null,
  }));
  return { rows, total: count ?? 0, query };
}
export type OrderRow = Awaited<ReturnType<typeof listOrders>>["rows"][number];

export async function getOrder(id: string, session: Session) {
  const supabase = await createSupabaseServerClient();
  const { data: order, error } = await supabase
    .from("orders")
    .select(
      "*, order_items(*), customers(id, number, name, whatsapp, address, city), quotations!orders_quotation_id_fkey(id, number), assignee:profiles!orders_assigned_to_fkey(full_name), canceller:profiles!orders_cancelled_by_fkey(full_name)",
    )
    .eq("id", id)
    .maybeSingle();
  if (error) throw error;
  if (!order) notFound();

  const [history, attachments, payments, costs, financials] = await Promise.all([
    supabase.from("order_status_history").select("*, actor:profiles!order_status_history_changed_by_fkey(full_name)").eq("order_id", id).order("changed_at", { ascending: false }),
    supabase.from("order_attachments").select("*, uploader:profiles!order_attachments_uploaded_by_fkey(full_name)").eq("order_id", id).order("created_at", { ascending: false }),
    can(session, "payments.view")
      ? supabase
          .from("payments")
          .select("*, creator:profiles!payments_created_by_fkey(full_name), verifier:profiles!payments_verified_by_fkey(full_name)")
          .eq("order_id", id)
          .order("payment_date", { ascending: false })
          .order("created_at", { ascending: false })
      : Promise.resolve({ data: null, error: null }),
    can(session, "costs.view") ? supabase.from("order_costs").select("*").eq("order_id", id).order("kind").order("incurred_on") : Promise.resolve({ data: null, error: null }),
    can(session, "costs.view") ? supabase.from("order_financials").select("*").eq("order_id", id).maybeSingle() : Promise.resolve({ data: null, error: null }),
  ]);

  return {
    order: { ...order, order_items: [...order.order_items].sort((a, b) => a.sort_order - b.sort_order) },
    history: check(history),
    attachments: check(attachments),
    payments: payments.data,
    costs: costs.data,
    financials: financials.data,
  };
}
export type OrderDetail = Awaited<ReturnType<typeof getOrder>>;

// -------------------------------------------------------------- payments
export async function listPayments(sp: SearchParams) {
  const query = parseListQuery(sp, { sortable: PAYMENT_SORTABLE, defaultSort: "payment_date" });
  const status = enumParam(sp, "status", PAYMENT_STATUS_VALUES);
  const method = enumParam(sp, "method", PAYMENT_METHOD_VALUES);
  const from = dateParam(sp, "from");
  const to = dateParam(sp, "to");
  const supabase = await createSupabaseServerClient();
  let q = supabase
    .from("payments")
    .select(
      "id, number, order_id, payment_type, method, amount, payment_date, status, proof_path, reference_no, payer_name, destination_account, notes, rejection_reason, refund_reason, verification_note, verified_at, orders(id, number, title, grand_total, balance_due, status), customers(id, name), creator:profiles!payments_created_by_fkey(full_name), verifier:profiles!payments_verified_by_fkey(full_name)",
      { count: "exact" },
    );
  if (status) q = q.eq("status", status);
  if (method) q = q.eq("method", method);
  if (from) q = q.gte("payment_date", from);
  if (to) q = q.lte("payment_date", to);
  const filter = searchFilter(query.q, ["number", "reference_no", "payer_name"]);
  if (filter) q = q.or(filter);
  const [a, b] = pageRange(query);
  const { data, count, error } = await q.order(query.sort, { ascending: query.dir === "asc" }).order("created_at", { ascending: false }).range(a, b);
  if (error) throw error;

  // Summary for the current filter (verified only = money actually received).
  let sumQ = supabase.from("payments").select("amount, status");
  if (from) sumQ = sumQ.gte("payment_date", from);
  if (to) sumQ = sumQ.lte("payment_date", to);
  if (method) sumQ = sumQ.eq("method", method);
  const { data: sums } = await sumQ;
  const summary = { verified: 0, pending: 0, pendingCount: 0, refunded: 0 };
  for (const s of sums ?? []) {
    if (s.status === "verified") summary.verified += s.amount;
    if (s.status === "pending") {
      summary.pending += s.amount;
      summary.pendingCount += 1;
    }
    if (s.status === "refunded") summary.refunded += s.amount;
  }

  const rows = (data ?? []).map((p) => ({
    id: p.id,
    number: p.number,
    orderId: p.order_id,
    orderNumber: p.orders?.number ?? "—",
    orderTitle: p.orders?.title ?? "",
    orderBalance: p.orders?.balance_due ?? 0,
    customer: p.customers?.name ?? "—",
    paymentType: p.payment_type,
    method: p.method,
    amount: p.amount,
    paymentDate: p.payment_date,
    status: p.status as PaymentStatus,
    proofPath: p.proof_path,
    referenceNo: p.reference_no,
    payerName: p.payer_name,
    destinationAccount: p.destination_account,
    notes: p.notes,
    reason: p.rejection_reason ?? p.refund_reason ?? p.verification_note,
    createdBy: p.creator?.full_name ?? null,
    verifiedBy: p.verifier?.full_name ?? null,
  }));
  return { rows, total: count ?? 0, query, summary };
}
export type PaymentRow = Awaited<ReturnType<typeof listPayments>>["rows"][number];

export async function getSalesDefaults() {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.from("system_settings").select("key, value").in("key", ["sales_defaults", "company_profile"]);
  const map = new Map((data ?? []).map((r) => [r.key, r.value]));
  const d = (map.get("sales_defaults") ?? {}) as Record<string, unknown>;
  return {
    validityDays: typeof d.quotation_validity_days === "number" ? d.quotation_validity_days : 14,
    taxRateBp: typeof d.default_tax_rate_bp === "number" ? d.default_tax_rate_bp : 0,
    terms: typeof d.quotation_terms === "string" ? d.quotation_terms : "",
    minDownPaymentPercent: typeof d.min_down_payment_percent === "number" ? d.min_down_payment_percent : 50,
  };
}

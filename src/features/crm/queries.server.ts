import "server-only";
import { notFound } from "next/navigation";
import { can } from "@/lib/permissions";
import type { Session } from "@/lib/auth/session";
import { check } from "@/lib/actions/result";
import { enumParam, pageRange, parseListQuery, searchFilter, firstParam, type SearchParams } from "@/lib/list-params";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { CustomerType, LeadSource, LeadStage } from "./constants";

const CUSTOMER_TYPE_VALUES = ["individual", "company", "government", "education", "organization", "reseller", "other"] as const;
const LEAD_STAGE_VALUES = ["new", "contacted", "qualified", "quotation", "won", "lost"] as const;
const LEAD_SOURCE_VALUES = ["whatsapp", "instagram", "facebook", "tiktok", "website", "marketplace", "referral", "walk_in", "event", "repeat_order", "other"] as const;

export const CUSTOMER_SORTABLE = ["name", "number", "created_at", "city"] as const;

export interface CustomerRow {
  id: string;
  number: string;
  name: string;
  customerType: CustomerType;
  companyName: string | null;
  whatsapp: string | null;
  email: string | null;
  city: string | null;
  archived: boolean;
  accountManager: string | null;
  orderCount: number;
  totalOrderValue: number;
  outstanding: number;
}

export async function listCustomers(sp: SearchParams) {
  const query = parseListQuery(sp, { sortable: CUSTOMER_SORTABLE, defaultSort: "created_at" });
  const type = enumParam(sp, "type", CUSTOMER_TYPE_VALUES);
  const archived = firstParam(sp.status) === "archived";
  const supabase = await createSupabaseServerClient();
  let q = supabase
    .from("customers")
    .select("id, number, name, customer_type, company_name, whatsapp, email, city, deleted_at, manager:profiles!customers_account_manager_id_fkey(full_name)", { count: "exact" });
  q = archived ? q.not("deleted_at", "is", null) : q.is("deleted_at", null);
  if (type) q = q.eq("customer_type", type);
  const filter = searchFilter(query.q, ["name", "company_name", "number", "whatsapp", "phone", "email", "city"]);
  if (filter) q = q.or(filter);
  const [from, to] = pageRange(query);
  const { data, count, error } = await q.order(query.sort, { ascending: query.dir === "asc" }).range(from, to);
  if (error) throw error;
  const ids = (data ?? []).map((c) => c.id);
  const stats = ids.length ? check(await supabase.from("customer_stats").select("*").in("customer_id", ids)) : [];
  const byId = new Map(stats.map((s) => [s.customer_id, s]));
  const rows: CustomerRow[] = (data ?? []).map((c) => {
    const s = byId.get(c.id);
    return {
      id: c.id,
      number: c.number,
      name: c.name,
      customerType: c.customer_type,
      companyName: c.company_name,
      whatsapp: c.whatsapp,
      email: c.email,
      city: c.city,
      archived: c.deleted_at !== null,
      accountManager: c.manager?.full_name ?? null,
      orderCount: s?.order_count ?? 0,
      totalOrderValue: s?.total_order_value ?? 0,
      outstanding: s?.outstanding ?? 0,
    };
  });
  return { rows, total: count ?? 0, query };
}

export async function getCustomerDetail(id: string, session: Session) {
  const supabase = await createSupabaseServerClient();
  const { data: customer, error } = await supabase
    .from("customers")
    .select("*, manager:profiles!customers_account_manager_id_fkey(full_name), creator:profiles!customers_created_by_fkey(full_name)")
    .eq("id", id)
    .maybeSingle();
  if (error) throw error;
  if (!customer) notFound();

  const [contacts, addresses, activities, stats, orders, quotations, payments, leads] = await Promise.all([
    supabase.from("customer_contacts").select("*").eq("customer_id", id).order("is_primary", { ascending: false }).order("name"),
    supabase.from("customer_addresses").select("*").eq("customer_id", id).order("is_default", { ascending: false }).order("label"),
    supabase.from("customer_activities").select("*, author:profiles!customer_activities_created_by_fkey(full_name)").eq("customer_id", id).order("occurred_at", { ascending: false }).limit(100),
    supabase.from("customer_stats").select("*").eq("customer_id", id).maybeSingle(),
    can(session, "orders.view")
      ? supabase.from("orders").select("id, number, title, order_date, deadline, status, grand_total, paid_amount, balance_due").eq("customer_id", id).order("order_date", { ascending: false }).limit(50)
      : Promise.resolve({ data: null, error: null }),
    can(session, "quotations.view")
      ? supabase.from("quotations").select("id, number, title, quotation_date, valid_until, status, grand_total").eq("customer_id", id).order("quotation_date", { ascending: false }).limit(50)
      : Promise.resolve({ data: null, error: null }),
    can(session, "payments.view")
      ? supabase.from("payments").select("id, number, payment_date, amount, status, payment_type, method, orders(number)").eq("customer_id", id).order("payment_date", { ascending: false }).limit(50)
      : Promise.resolve({ data: null, error: null }),
    can(session, "leads.view")
      ? supabase.from("leads").select("id, number, name, stage, created_at").eq("customer_id", id).order("created_at", { ascending: false })
      : Promise.resolve({ data: null, error: null }),
  ]);

  return {
    customer,
    contacts: check(contacts),
    addresses: check(addresses),
    activities: check(activities),
    stats: stats.data,
    orders: orders.data,
    quotations: quotations.data,
    payments: payments.data,
    leads: leads.data,
  };
}
export type CustomerDetail = Awaited<ReturnType<typeof getCustomerDetail>>;

export const LEAD_SORTABLE = ["created_at", "name", "next_follow_up_at", "estimated_budget", "target_date"] as const;

export async function listLeads(sp: SearchParams, session: Session) {
  const query = parseListQuery(sp, { sortable: LEAD_SORTABLE, defaultSort: "created_at" });
  const stage = enumParam(sp, "stage", LEAD_STAGE_VALUES);
  const source = enumParam(sp, "source", LEAD_SOURCE_VALUES);
  const mine = firstParam(sp.owner) === "me";
  const archived = firstParam(sp.status) === "archived";
  const supabase = await createSupabaseServerClient();
  let q = supabase
    .from("leads")
    .select("id, number, name, company_name, whatsapp, source, stage, estimated_budget, target_date, next_follow_up_at, customer_id, created_at, assignee:profiles!leads_assigned_to_fkey(full_name)", { count: "exact" });
  q = archived ? q.not("deleted_at", "is", null) : q.is("deleted_at", null);
  if (stage) q = q.eq("stage", stage);
  if (source) q = q.eq("source", source);
  if (mine) q = q.eq("assigned_to", session.userId);
  const filter = searchFilter(query.q, ["name", "company_name", "number", "whatsapp", "email", "needs"]);
  if (filter) q = q.or(filter);
  const [from, to] = pageRange(query);
  const { data, count, error } = await q.order(query.sort, { ascending: query.dir === "asc", nullsFirst: false }).range(from, to);
  if (error) throw error;

  const { data: stageRows } = await supabase.from("leads").select("stage").is("deleted_at", null);
  const stageCounts: Partial<Record<LeadStage, number>> = {};
  for (const r of stageRows ?? []) stageCounts[r.stage] = (stageCounts[r.stage] ?? 0) + 1;

  const rows = (data ?? []).map((l) => ({
    id: l.id,
    number: l.number,
    name: l.name,
    companyName: l.company_name,
    whatsapp: l.whatsapp,
    source: l.source as LeadSource,
    stage: l.stage as LeadStage,
    estimatedBudget: l.estimated_budget,
    targetDate: l.target_date,
    nextFollowUpAt: l.next_follow_up_at,
    converted: l.customer_id !== null,
    assignee: l.assignee?.full_name ?? null,
    createdAt: l.created_at,
  }));
  return { rows, total: count ?? 0, query, stageCounts };
}
export type LeadRow = Awaited<ReturnType<typeof listLeads>>["rows"][number];

export async function getLeadDetail(id: string) {
  const supabase = await createSupabaseServerClient();
  const { data: lead, error } = await supabase
    .from("leads")
    .select("*, assignee:profiles!leads_assigned_to_fkey(full_name), customer:customers(id, name, number)")
    .eq("id", id)
    .maybeSingle();
  if (error) throw error;
  if (!lead) notFound();
  const [activities, quotations] = await Promise.all([
    supabase.from("lead_activities").select("*, author:profiles!lead_activities_created_by_fkey(full_name)").eq("lead_id", id).order("occurred_at", { ascending: false }).limit(200),
    supabase.from("quotations").select("id, number, title, status, grand_total, quotation_date").eq("lead_id", id).order("created_at", { ascending: false }),
  ]);
  return { lead, activities: check(activities), quotations: quotations.data ?? [] };
}
export type LeadDetail = Awaited<ReturnType<typeof getLeadDetail>>;

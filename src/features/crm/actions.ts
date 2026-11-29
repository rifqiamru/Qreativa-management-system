"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAction } from "@/lib/auth/session";
import { check, parseInput, runAction, type ActionResult } from "@/lib/actions/result";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  addressSchema,
  contactSchema,
  convertLeadSchema,
  customerActivitySchema,
  customerSchema,
  leadActivitySchema,
  leadSchema,
  leadStageSchema,
} from "./schemas";

const idSchema = z.uuid();

// ---------------------------------------------------------------- customers
export async function saveCustomerAction(input: unknown): Promise<ActionResult<{ id: string }>> {
  return runAction(async () => {
    await requireAction("customers.manage");
    const v = parseInput(customerSchema, input);
    const supabase = await createSupabaseServerClient();
    const row = {
      name: v.name,
      customer_type: v.customerType,
      company_name: v.companyName,
      phone: v.phone,
      whatsapp: v.whatsapp,
      email: v.email,
      address: v.address,
      city: v.city,
      province: v.province,
      postal_code: v.postalCode,
      tax_id: v.taxId,
      notes: v.notes,
      account_manager_id: v.accountManagerId,
    };
    const saved = v.id
      ? check<{ id: string }>(await supabase.from("customers").update(row).eq("id", v.id).select("id").single())
      : check<{ id: string }>(await supabase.from("customers").insert(row).select("id").single());
    revalidatePath("/customers");
    return { id: saved.id };
  }, "Data pelanggan disimpan");
}

export async function setCustomerArchivedAction(id: unknown, archived: unknown): Promise<ActionResult> {
  return runAction(async () => {
    await requireAction("customers.manage");
    const customerId = parseInput(idSchema, id);
    const flag = parseInput(z.boolean(), archived);
    const supabase = await createSupabaseServerClient();
    check(
      await supabase
        .from("customers")
        .update({ deleted_at: flag ? new Date().toISOString() : null, is_active: !flag })
        .eq("id", customerId)
        .select("id")
        .single(),
    );
    revalidatePath("/customers");
    revalidatePath(`/customers/${customerId}`);
    return null;
  }, archived ? "Pelanggan diarsipkan" : "Pelanggan diaktifkan kembali");
}

export async function saveContactAction(input: unknown): Promise<ActionResult> {
  return runAction(async () => {
    await requireAction("customers.manage");
    const v = parseInput(contactSchema, input);
    const supabase = await createSupabaseServerClient();
    if (v.isPrimary) {
      check(await supabase.from("customer_contacts").update({ is_primary: false }).eq("customer_id", v.customerId).neq("id", v.id ?? "00000000-0000-0000-0000-000000000000"));
    }
    const row = {
      customer_id: v.customerId,
      name: v.name,
      position: v.position,
      phone: v.phone,
      whatsapp: v.whatsapp,
      email: v.email,
      is_primary: v.isPrimary,
      notes: v.notes,
    };
    if (v.id) check(await supabase.from("customer_contacts").update(row).eq("id", v.id).eq("customer_id", v.customerId).select("id").single());
    else check(await supabase.from("customer_contacts").insert(row));
    revalidatePath(`/customers/${v.customerId}`);
    return null;
  }, "Kontak disimpan");
}

export async function deleteContactAction(id: unknown, customerId: unknown): Promise<ActionResult> {
  return runAction(async () => {
    await requireAction("customers.manage");
    const supabase = await createSupabaseServerClient();
    const cid = parseInput(idSchema, customerId);
    check(await supabase.from("customer_contacts").delete().eq("id", parseInput(idSchema, id)).eq("customer_id", cid));
    revalidatePath(`/customers/${cid}`);
    return null;
  }, "Kontak dihapus");
}

export async function saveAddressAction(input: unknown): Promise<ActionResult> {
  return runAction(async () => {
    await requireAction("customers.manage");
    const v = parseInput(addressSchema, input);
    const supabase = await createSupabaseServerClient();
    if (v.isDefault) {
      check(await supabase.from("customer_addresses").update({ is_default: false }).eq("customer_id", v.customerId).neq("id", v.id ?? "00000000-0000-0000-0000-000000000000"));
    }
    const row = {
      customer_id: v.customerId,
      label: v.label,
      recipient_name: v.recipientName,
      phone: v.phone,
      address: v.address,
      city: v.city,
      province: v.province,
      postal_code: v.postalCode,
      is_default: v.isDefault,
    };
    if (v.id) check(await supabase.from("customer_addresses").update(row).eq("id", v.id).eq("customer_id", v.customerId).select("id").single());
    else check(await supabase.from("customer_addresses").insert(row));
    revalidatePath(`/customers/${v.customerId}`);
    return null;
  }, "Alamat disimpan");
}

export async function deleteAddressAction(id: unknown, customerId: unknown): Promise<ActionResult> {
  return runAction(async () => {
    await requireAction("customers.manage");
    const supabase = await createSupabaseServerClient();
    const cid = parseInput(idSchema, customerId);
    check(await supabase.from("customer_addresses").delete().eq("id", parseInput(idSchema, id)).eq("customer_id", cid));
    revalidatePath(`/customers/${cid}`);
    return null;
  }, "Alamat dihapus");
}

export async function addCustomerActivityAction(input: unknown): Promise<ActionResult> {
  return runAction(async () => {
    const session = await requireAction("customers.manage");
    const v = parseInput(customerActivitySchema, input);
    const supabase = await createSupabaseServerClient();
    check(
      await supabase.from("customer_activities").insert({
        customer_id: v.customerId,
        activity_type: v.activityType,
        summary: v.summary,
        occurred_at: v.occurredAt ?? new Date().toISOString(),
        created_by: session.userId,
      }),
    );
    revalidatePath(`/customers/${v.customerId}`);
    return null;
  }, "Komunikasi dicatat");
}

export async function deleteCustomerActivityAction(id: unknown, customerId: unknown): Promise<ActionResult> {
  return runAction(async () => {
    await requireAction("customers.manage");
    const supabase = await createSupabaseServerClient();
    const cid = parseInput(idSchema, customerId);
    check(await supabase.from("customer_activities").delete().eq("id", parseInput(idSchema, id)).eq("customer_id", cid));
    revalidatePath(`/customers/${cid}`);
    return null;
  }, "Catatan dihapus");
}

// -------------------------------------------------------------------- leads
export async function saveLeadAction(input: unknown): Promise<ActionResult<{ id: string }>> {
  return runAction(async () => {
    await requireAction("leads.manage");
    const v = parseInput(leadSchema, input);
    const supabase = await createSupabaseServerClient();
    const row = {
      name: v.name,
      company_name: v.companyName,
      customer_type: v.customerType,
      phone: v.phone,
      whatsapp: v.whatsapp,
      email: v.email,
      source: v.source,
      needs: v.needs,
      estimated_budget: v.estimatedBudget,
      estimated_quantity: v.estimatedQuantity,
      target_date: v.targetDate,
      assigned_to: v.assignedTo,
      next_follow_up_at: v.nextFollowUpAt,
      notes: v.notes,
    };
    const saved = v.id
      ? check<{ id: string }>(await supabase.from("leads").update(row).eq("id", v.id).select("id").single())
      : check<{ id: string }>(await supabase.from("leads").insert(row).select("id").single());
    revalidatePath("/leads");
    return { id: saved.id };
  }, "Prospek disimpan");
}

export async function changeLeadStageAction(input: unknown): Promise<ActionResult> {
  return runAction(async () => {
    await requireAction("leads.manage");
    const v = parseInput(leadStageSchema, input);
    const supabase = await createSupabaseServerClient();
    check(
      await supabase
        .from("leads")
        .update({ stage: v.stage, lost_reason: v.stage === "lost" ? v.lostReason : null })
        .eq("id", v.id)
        .select("id")
        .single(),
    );
    revalidatePath("/leads");
    revalidatePath(`/leads/${v.id}`);
    return null;
  }, "Tahap prospek diperbarui");
}

export async function addLeadActivityAction(input: unknown): Promise<ActionResult> {
  return runAction(async () => {
    const session = await requireAction("leads.manage");
    const v = parseInput(leadActivitySchema, input);
    const supabase = await createSupabaseServerClient();
    check(
      await supabase.from("lead_activities").insert({
        lead_id: v.leadId,
        activity_type: v.activityType,
        summary: v.summary,
        occurred_at: v.occurredAt ?? new Date().toISOString(),
        next_follow_up_at: v.nextFollowUpAt,
        created_by: session.userId,
      }),
    );
    revalidatePath(`/leads/${v.leadId}`);
    revalidatePath("/leads");
    return null;
  }, "Aktivitas follow-up dicatat");
}

export async function convertLeadAction(input: unknown): Promise<ActionResult<{ customerId: string }>> {
  return runAction(async () => {
    await requireAction("leads.manage");
    await requireAction("customers.manage");
    const v = parseInput(convertLeadSchema, input);
    const supabase = await createSupabaseServerClient();
    const customerId = check(await supabase.rpc("convert_lead_to_customer", { p_lead_id: v.leadId, p_customer_id: v.customerId ?? undefined }));
    revalidatePath(`/leads/${v.leadId}`);
    revalidatePath("/customers");
    return { customerId };
  }, "Prospek dikonversi menjadi pelanggan");
}

export async function setLeadArchivedAction(id: unknown, archived: unknown): Promise<ActionResult> {
  return runAction(async () => {
    await requireAction("leads.manage");
    const leadId = parseInput(idSchema, id);
    const flag = parseInput(z.boolean(), archived);
    const supabase = await createSupabaseServerClient();
    check(await supabase.from("leads").update({ deleted_at: flag ? new Date().toISOString() : null }).eq("id", leadId).select("id").single());
    revalidatePath("/leads");
    revalidatePath(`/leads/${leadId}`);
    return null;
  }, archived ? "Prospek diarsipkan" : "Prospek dipulihkan");
}

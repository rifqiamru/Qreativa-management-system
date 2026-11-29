"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { publicEnv } from "@/lib/env";
import { requireAction } from "@/lib/auth/session";
import { ActionError } from "@/lib/actions/errors";
import { check, parseInput, runAction, type ActionResult } from "@/lib/actions/result";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { companyProfileSchema, documentTypeSchema, salesDefaultsSchema } from "./schemas";

const inviteSchema = z.object({
  email: z.email("Email tidak valid").trim().toLowerCase(),
  fullName: z.string().trim().min(2, "Nama minimal 2 karakter").max(120),
  roleIds: z.array(z.uuid()).min(1, "Pilih minimal satu role"),
});

/** Invite a teammate: Supabase Auth sends the email; roles are assigned through RLS as the inviter. */
export async function inviteUserAction(input: unknown): Promise<ActionResult> {
  return runAction(async () => {
    const session = await requireAction("users.manage");
    const v = parseInput(inviteSchema, input);
    const supabase = await createSupabaseServerClient();
    const roles = check(await supabase.from("roles").select("id, code").in("id", v.roleIds));
    if (roles.some((r) => r.code === "owner") && !session.isOwner) throw new ActionError("Hanya Owner yang dapat memberikan role Owner", "forbidden");

    const admin = createSupabaseAdminClient();
    const { data, error } = await admin.auth.admin.inviteUserByEmail(v.email, {
      data: { full_name: v.fullName },
      redirectTo: `${publicEnv.NEXT_PUBLIC_APP_URL}/auth/callback?next=/reset-password`,
    });
    if (error || !data.user) {
      throw new ActionError(error?.message.toLowerCase().includes("already") ? "Email sudah terdaftar" : "Undangan gagal dikirim. Periksa konfigurasi email Supabase.", "validation");
    }
    check(await supabase.from("user_roles").insert(roles.map((r) => ({ user_id: data.user.id, role_id: r.id, assigned_by: session.userId }))));
    revalidatePath("/settings/users");
    return null;
  }, "Undangan terkirim");
}

const userRolesSchema = z.object({ userId: z.uuid(), roleIds: z.array(z.uuid()) });

export async function setUserRolesAction(input: unknown): Promise<ActionResult> {
  return runAction(async () => {
    const session = await requireAction("users.manage");
    const v = parseInput(userRolesSchema, input);
    const supabase = await createSupabaseServerClient();
    const current = check(await supabase.from("user_roles").select("role_id").eq("user_id", v.userId)).map((r) => r.role_id);
    const toAdd = v.roleIds.filter((id) => !current.includes(id));
    const toRemove = current.filter((id) => !v.roleIds.includes(id));
    // Add first so that swapping roles never leaves the last Owner without the role.
    if (toAdd.length) check(await supabase.from("user_roles").insert(toAdd.map((role_id) => ({ user_id: v.userId, role_id, assigned_by: session.userId }))));
    if (toRemove.length) check(await supabase.from("user_roles").delete().eq("user_id", v.userId).in("role_id", toRemove));
    revalidatePath("/settings/users");
    return null;
  }, "Role pengguna diperbarui");
}

export async function setUserActiveAction(userId: unknown, active: unknown): Promise<ActionResult> {
  return runAction(async () => {
    await requireAction("users.manage");
    const id = parseInput(z.uuid(), userId);
    const flag = parseInput(z.boolean(), active);
    const supabase = await createSupabaseServerClient();
    // Database guard: cannot deactivate self or the last Owner; RLS needs users.manage.
    check(await supabase.from("profiles").update({ is_active: flag }).eq("id", id).select("id").single());
    // Also block sign-in at the Auth layer. RLS already denies all data access for inactive users.
    const admin = createSupabaseAdminClient();
    const { error } = await admin.auth.admin.updateUserById(id, { ban_duration: flag ? "none" : "876000h" });
    if (error) console.error("[users] ban update failed", error.message);
    revalidatePath("/settings/users");
    return null;
  }, active ? "Pengguna diaktifkan" : "Pengguna dinonaktifkan");
}

const permissionToggleSchema = z.object({ roleId: z.uuid(), permissionId: z.uuid(), granted: z.boolean() });

export async function togglePermissionAction(input: unknown): Promise<ActionResult> {
  return runAction(async () => {
    const session = await requireAction("roles.manage");
    const v = parseInput(permissionToggleSchema, input);
    const supabase = await createSupabaseServerClient();
    if (v.granted) {
      check(await supabase.from("role_permissions").upsert({ role_id: v.roleId, permission_id: v.permissionId, granted_by: session.userId }, { onConflict: "role_id,permission_id", ignoreDuplicates: true }));
    } else {
      check(await supabase.from("role_permissions").delete().eq("role_id", v.roleId).eq("permission_id", v.permissionId));
    }
    revalidatePath("/settings/permissions");
    return null;
  });
}

export async function saveDocumentTypeAction(input: unknown): Promise<ActionResult> {
  return runAction(async () => {
    await requireAction("numbering.manage");
    const v = parseInput(documentTypeSchema, input);
    const supabase = await createSupabaseServerClient();
    check(
      await supabase
        .from("document_types")
        .update({ prefix: v.prefix, code: v.code, padding: v.padding, yearly_reset: v.yearlyReset })
        .eq("doc_type", v.docType)
        .select("id")
        .single(),
    );
    revalidatePath("/settings/numbering");
    return null;
  }, "Format penomoran disimpan");
}

const bumpSchema = z.object({ sequenceId: z.uuid(), lastNumber: z.number().int().min(0).max(9_999_999_999) });

/** Moves a counter forward (e.g. when migrating from a previous system). Never backwards — enforced in SQL. */
export async function bumpSequenceAction(input: unknown): Promise<ActionResult> {
  return runAction(async () => {
    await requireAction("numbering.manage");
    const v = parseInput(bumpSchema, input);
    const supabase = await createSupabaseServerClient();
    check(await supabase.from("document_sequences").update({ last_number: v.lastNumber }).eq("id", v.sequenceId).select("id").single());
    revalidatePath("/settings/numbering");
    return null;
  }, "Nomor urut diperbarui");
}

export async function saveCompanyProfileAction(input: unknown): Promise<ActionResult> {
  return runAction(async () => {
    await requireAction("settings.manage");
    const v = parseInput(companyProfileSchema, input);
    const supabase = await createSupabaseServerClient();
    const value = {
      name: v.name, tagline: v.tagline, address: v.address, city: v.city, phone: v.phone, whatsapp: v.whatsapp, email: v.email, website: v.website, npwp: v.npwp,
      bank_accounts: v.bankAccounts.map((b) => ({ bank: b.bank, account_number: b.accountNumber, account_name: b.accountName })),
    };
    check(await supabase.from("system_settings").update({ value }).eq("key", "company_profile").select("id").single());
    revalidatePath("/settings/company");
    return null;
  }, "Profil perusahaan disimpan");
}

export async function saveSalesDefaultsAction(input: unknown): Promise<ActionResult> {
  return runAction(async () => {
    await requireAction("settings.manage");
    const v = parseInput(salesDefaultsSchema, input);
    const supabase = await createSupabaseServerClient();
    const value = {
      quotation_validity_days: v.quotationValidityDays,
      default_tax_rate_bp: Math.round(v.defaultTaxPercent * 100),
      quotation_terms: v.quotationTerms,
      min_down_payment_percent: v.minDownPaymentPercent,
    };
    check(await supabase.from("system_settings").update({ value }).eq("key", "sales_defaults").select("id").single());
    revalidatePath("/settings/system");
    return null;
  }, "Pengaturan sistem disimpan");
}

"use server";
import { z } from "zod";
import { requireAction } from "@/lib/auth/session";
import { check, parseInput, runAction, type ActionResult } from "@/lib/actions/result";
import { searchFilter } from "@/lib/list-params";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export interface CustomerOption {
  id: string;
  name: string;
  number: string;
  companyName: string | null;
  whatsapp: string | null;
  address: string | null;
}

export async function searchCustomersAction(q: unknown): Promise<ActionResult<CustomerOption[]>> {
  return runAction(async () => {
    await requireAction("customers.view");
    const term = parseInput(z.string().max(100), q);
    const supabase = await createSupabaseServerClient();
    let query = supabase
      .from("customers")
      .select("id, name, number, company_name, whatsapp, address, city")
      .is("deleted_at", null)
      .eq("is_active", true)
      .order("name")
      .limit(20);
    const filter = searchFilter(term, ["name", "company_name", "number", "whatsapp", "email"]);
    if (filter) query = query.or(filter);
    const rows = check(await query);
    return rows.map((c) => ({
      id: c.id,
      name: c.name,
      number: c.number,
      companyName: c.company_name,
      whatsapp: c.whatsapp,
      address: [c.address, c.city].filter(Boolean).join(", ") || null,
    }));
  });
}

export interface ProductOption {
  id: string;
  name: string;
  sku: string;
  unit: string;
  referencePrice: number;
  description: string | null;
  categoryName: string | null;
}

export async function searchProductsAction(q: unknown): Promise<ActionResult<ProductOption[]>> {
  return runAction(async () => {
    await requireAction();
    const term = parseInput(z.string().max(100), q);
    const supabase = await createSupabaseServerClient();
    let query = supabase
      .from("products")
      .select("id, name, sku, unit, reference_price, description, product_categories(name)")
      .is("deleted_at", null)
      .eq("is_active", true)
      .order("name")
      .limit(20);
    const filter = searchFilter(term, ["name", "sku"]);
    if (filter) query = query.or(filter);
    const rows = check(await query);
    return rows.map((p) => ({
      id: p.id,
      name: p.name,
      sku: p.sku,
      unit: p.unit,
      referencePrice: p.reference_price,
      description: p.description,
      categoryName: p.product_categories?.name ?? null,
    }));
  });
}

/** Short-lived signed URL for a private file. Storage RLS decides access. */
export async function getFileUrlAction(path: unknown): Promise<ActionResult<string>> {
  return runAction(async () => {
    await requireAction();
    const p = parseInput(z.string().regex(/^(orders|payments|products)\/[A-Za-z0-9._/-]+$/, "Path tidak valid"), path);
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase.storage.from("qms-files").createSignedUrl(p, 300);
    if (error || !data) throw new Error("File tidak ditemukan atau Anda tidak memiliki akses");
    return data.signedUrl;
  });
}

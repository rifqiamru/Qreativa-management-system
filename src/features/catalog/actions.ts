"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAction } from "@/lib/auth/session";
import { check, parseInput, runAction, type ActionResult } from "@/lib/actions/result";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { categorySchema, productSchema } from "./schemas";

export async function saveCategoryAction(input: unknown): Promise<ActionResult> {
  return runAction(async () => {
    await requireAction("products.manage");
    const v = parseInput(categorySchema, input);
    const supabase = await createSupabaseServerClient();
    const row = { code: v.code, name: v.name, description: v.description, sort_order: v.sortOrder, is_active: v.isActive };
    if (v.id) check(await supabase.from("product_categories").update(row).eq("id", v.id).select("id").single());
    else check(await supabase.from("product_categories").insert(row));
    revalidatePath("/products");
    return null;
  }, "Kategori disimpan");
}

export async function deleteCategoryAction(id: unknown): Promise<ActionResult> {
  return runAction(async () => {
    await requireAction("products.manage");
    const supabase = await createSupabaseServerClient();
    // FK (on delete restrict) refuses deletion while products use the category.
    check(await supabase.from("product_categories").delete().eq("id", parseInput(z.uuid(), id)));
    revalidatePath("/products");
    return null;
  }, "Kategori dihapus");
}

export async function saveProductAction(input: unknown): Promise<ActionResult<{ id: string }>> {
  return runAction(async () => {
    await requireAction("products.manage");
    const v = parseInput(productSchema, input);
    const supabase = await createSupabaseServerClient();
    const row = {
      sku: v.sku.toUpperCase(),
      name: v.name,
      category_id: v.categoryId,
      description: v.description,
      unit: v.unit,
      reference_price: v.referencePrice,
      reference_cost: v.referenceCost,
      material_notes: v.materialNotes,
      production_days: v.productionDays,
      min_order_qty: v.minOrderQty,
      photo_path: v.photoPath,
      is_active: v.isActive,
    };
    const saved = v.id
      ? check<{ id: string }>(await supabase.from("products").update(row).eq("id", v.id).select("id").single())
      : check<{ id: string }>(await supabase.from("products").insert(row).select("id").single());
    revalidatePath("/products");
    return { id: saved.id };
  }, "Produk disimpan");
}

export async function archiveProductAction(id: unknown): Promise<ActionResult> {
  return runAction(async () => {
    await requireAction("products.manage");
    const supabase = await createSupabaseServerClient();
    // Soft delete: quotations/orders keep their own snapshot of name & price.
    check(
      await supabase.from("products").update({ deleted_at: new Date().toISOString(), is_active: false }).eq("id", parseInput(z.uuid(), id)).select("id").single(),
    );
    revalidatePath("/products");
    return null;
  }, "Produk dihapus dari katalog");
}

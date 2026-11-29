import "server-only";
import { check } from "@/lib/actions/result";
import { firstParam, pageRange, parseListQuery, searchFilter, uuidParam, type SearchParams } from "@/lib/list-params";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const PRODUCT_SORTABLE = ["name", "sku", "reference_price", "created_at"] as const;

export async function listCategories() {
  const supabase = await createSupabaseServerClient();
  const cats = check(await supabase.from("product_categories").select("*").order("sort_order").order("name"));
  const { data: used } = await supabase.from("products").select("category_id").is("deleted_at", null);
  const counts = new Map<string, number>();
  for (const p of used ?? []) counts.set(p.category_id, (counts.get(p.category_id) ?? 0) + 1);
  return cats.map((c) => ({ ...c, productCount: counts.get(c.id) ?? 0 }));
}
export type CategoryRow = Awaited<ReturnType<typeof listCategories>>[number];

export async function listProducts(sp: SearchParams) {
  const query = parseListQuery(sp, { sortable: PRODUCT_SORTABLE, defaultSort: "name", defaultDir: "asc" });
  const category = uuidParam(sp, "category");
  const status = firstParam(sp.status);
  const supabase = await createSupabaseServerClient();
  let q = supabase.from("products").select("*, product_categories(name)", { count: "exact" }).is("deleted_at", null);
  if (category) q = q.eq("category_id", category);
  if (status === "active") q = q.eq("is_active", true);
  if (status === "inactive") q = q.eq("is_active", false);
  const filter = searchFilter(query.q, ["name", "sku", "description"]);
  if (filter) q = q.or(filter);
  const [from, to] = pageRange(query);
  const { data, count, error } = await q.order(query.sort, { ascending: query.dir === "asc" }).range(from, to);
  if (error) throw error;
  const paths = (data ?? []).map((p) => p.photo_path).filter((p): p is string => Boolean(p));
  const urls = new Map<string, string>();
  if (paths.length) {
    const { data: signed } = await supabase.storage.from("qms-files").createSignedUrls(paths, 600);
    for (const s of signed ?? []) if (s.path && s.signedUrl) urls.set(s.path, s.signedUrl);
  }
  const rows = (data ?? []).map((p) => ({
    id: p.id,
    sku: p.sku,
    name: p.name,
    categoryId: p.category_id,
    categoryName: p.product_categories?.name ?? "—",
    description: p.description,
    unit: p.unit,
    referencePrice: p.reference_price,
    referenceCost: p.reference_cost,
    materialNotes: p.material_notes,
    productionDays: p.production_days,
    minOrderQty: p.min_order_qty,
    photoPath: p.photo_path,
    photoUrl: p.photo_path ? (urls.get(p.photo_path) ?? null) : null,
    isActive: p.is_active,
  }));
  return { rows, total: count ?? 0, query };
}
export type ProductRow = Awaited<ReturnType<typeof listProducts>>["rows"][number];

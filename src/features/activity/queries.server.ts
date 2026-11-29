import "server-only";
import { dateParam, enumParam, pageRange, parseListQuery, searchFilter, uuidParam, type SearchParams } from "@/lib/list-params";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { addDays } from "@/lib/utils/dates";
import { ENTITY_LABELS } from "./labels";

const ENTITY_VALUES = Object.keys(ENTITY_LABELS);

export async function listActivity(sp: SearchParams) {
  const query = parseListQuery(sp, { sortable: ["created_at"], defaultSort: "created_at" });
  const entity = enumParam(sp, "entity", ENTITY_VALUES);
  const actor = uuidParam(sp, "actor");
  const from = dateParam(sp, "from");
  const to = dateParam(sp, "to");
  const supabase = await createSupabaseServerClient();
  let q = supabase.from("activity_logs").select("*, actor:profiles!activity_logs_actor_id_fkey(full_name)", { count: "exact" });
  if (entity) q = q.eq("entity_type", entity);
  if (actor) q = q.eq("actor_id", actor);
  if (from) q = q.gte("created_at", `${from}T00:00:00+07:00`);
  if (to) q = q.lt("created_at", `${addDays(to, 1)}T00:00:00+07:00`);
  const filter = searchFilter(query.q, ["entity_label", "summary", "action"]);
  if (filter) q = q.or(filter);
  const [a, b] = pageRange(query);
  const { data, count, error } = await q.order("created_at", { ascending: query.dir === "asc" }).range(a, b);
  if (error) throw error;
  return {
    rows: (data ?? []).map((r) => ({
      id: r.id, action: r.action, entityType: r.entity_type, entityId: r.entity_id, entityLabel: r.entity_label, summary: r.summary,
      changes: r.changes, createdAt: r.created_at, actor: r.actor?.full_name ?? null,
    })),
    total: count ?? 0,
    query,
  };
}
export type ActivityRow = Awaited<ReturnType<typeof listActivity>>["rows"][number];

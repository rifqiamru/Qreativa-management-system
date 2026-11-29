import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { PERMISSIONS } from "@/lib/permissions";
import { ORDER_EDITABLE_STATUSES, ORDER_STATUSES, ORDER_TRANSITIONS, QUOTATION_TRANSITIONS, nextOrderStatuses } from "./constants";

const migrationsDir = join(process.cwd(), "supabase/migrations");
const sql = readdirSync(migrationsDir)
  .filter((f) => f.endsWith(".sql"))
  .map((f) => readFileSync(join(migrationsDir, f), "utf8"))
  .join("\n");

function sqlCaseMap(fnName: string): Record<string, string[]> {
  const start = sql.indexOf(`function app.${fnName}`);
  const body = sql.slice(start, sql.indexOf("$$;", start));
  const map: Record<string, string[]> = {};
  for (const m of body.matchAll(/when '(\w+)' then array\[([^\]]*)\]/g)) {
    map[m[1]!] = [...m[2]!.matchAll(/'(\w+)'/g)].map((x) => x[1]!);
  }
  return map;
}

describe("TS ↔ SQL parity", () => {
  it("order transitions match app.order_next_statuses", () => {
    const fromSql = sqlCaseMap("order_next_statuses");
    for (const status of ORDER_STATUSES.map((s) => s.value)) {
      expect([...ORDER_TRANSITIONS[status]].sort(), status).toEqual((fromSql[status] ?? []).sort());
    }
  });

  it("quotation transitions match app.quotation_next_statuses", () => {
    const fromSql = sqlCaseMap("quotation_next_statuses");
    for (const [status, next] of Object.entries(QUOTATION_TRANSITIONS)) {
      expect([...next].sort(), status).toEqual((fromSql[status] ?? []).sort());
    }
  });

  it("editable statuses match app.order_items_editable", () => {
    const m = sql.match(/order_items_editable[\s\S]*?p_status in \(([^)]*)\)/);
    expect(m).not.toBeNull();
    const fromSql = [...m![1]!.matchAll(/'(\w+)'/g)].map((x) => x[1]);
    expect([...ORDER_EDITABLE_STATUSES].sort()).toEqual(fromSql.sort());
  });

  it("permission catalogue matches the seeded permissions", () => {
    const seed = sql.slice(sql.indexOf("insert into public.permissions"), sql.indexOf("-- Default permission matrix"));
    const codes = [...seed.matchAll(/\('([a-z_]+\.[a-z_]+)'/g)].map((x) => x[1]);
    expect([...PERMISSIONS].sort()).toEqual(codes.sort());
  });

  it("on_hold resumes only to the held-from status", () => {
    expect(nextOrderStatuses("on_hold", "in_production")).toEqual(["in_production", "cancelled"]);
    expect(nextOrderStatuses("completed", null)).toEqual([]);
  });
});

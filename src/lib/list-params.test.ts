import { describe, expect, it } from "vitest";
import { enumParam, pageRange, parseListQuery, searchFilter, uuidParam } from "./list-params";

describe("list params", () => {
  it("parses and clamps", () => {
    const q = parseListQuery({ page: "-3", size: "999", sort: "evil", dir: "x" }, { sortable: ["name"], defaultSort: "name", defaultDir: "asc" });
    expect(q).toEqual({ q: "", page: 1, pageSize: 20, sort: "name", dir: "asc" });
    expect(pageRange({ page: 3, pageSize: 20 })).toEqual([40, 59]);
  });
  it("search filter cannot inject PostgREST clauses", () => {
    expect(searchFilter("a,b),id.eq.1", ["name", "email"])).toBe("name.ilike.%a b id.eq.1%,email.ilike.%a b id.eq.1%");
    expect(searchFilter("  ", ["name"])).toBeNull();
  });
  it("validates enum and uuid params", () => {
    expect(enumParam({ s: "won" }, "s", ["won", "lost"] as const)).toBe("won");
    expect(enumParam({ s: "drop" }, "s", ["won"] as const)).toBeNull();
    expect(uuidParam({ id: "not-a-uuid" }, "id")).toBeNull();
  });
});

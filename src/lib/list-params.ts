/** URL ↔ list query helpers shared by server pages and client tables. */
export type SearchParams = Record<string, string | string[] | undefined>;

export const PAGE_SIZES = [10, 20, 50, 100] as const;
export const DEFAULT_PAGE_SIZE = 20;

export interface ListQuery {
  q: string;
  page: number;
  pageSize: number;
  sort: string;
  dir: "asc" | "desc";
}

export function firstParam(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

export function parseListQuery(
  sp: SearchParams,
  opts: { sortable: readonly string[]; defaultSort: string; defaultDir?: "asc" | "desc" },
): ListQuery {
  const page = Number.parseInt(firstParam(sp.page) ?? "1", 10);
  const size = Number.parseInt(firstParam(sp.size) ?? String(DEFAULT_PAGE_SIZE), 10);
  const sort = firstParam(sp.sort) ?? "";
  const dir = firstParam(sp.dir);
  return {
    q: (firstParam(sp.q) ?? "").trim().slice(0, 100),
    page: Number.isFinite(page) && page > 0 ? Math.min(page, 10_000) : 1,
    pageSize: (PAGE_SIZES as readonly number[]).includes(size) ? size : DEFAULT_PAGE_SIZE,
    sort: opts.sortable.includes(sort) ? sort : opts.defaultSort,
    dir: dir === "asc" || dir === "desc" ? dir : (opts.defaultDir ?? "desc"),
  };
}

/** Returns the filter value only when it is one of the allowed values. */
export function enumParam<T extends string>(sp: SearchParams, key: string, allowed: readonly T[]): T | null {
  const value = firstParam(sp[key]);
  return value && (allowed as readonly string[]).includes(value) ? (value as T) : null;
}

export function uuidParam(sp: SearchParams, key: string): string | null {
  const value = firstParam(sp[key]);
  return value && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value) ? value : null;
}

export function dateParam(sp: SearchParams, key: string): string | null {
  const value = firstParam(sp[key]);
  return value && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value)) ? value : null;
}

/**
 * Builds a safe PostgREST `or=(...)` filter for a free-text search.
 * Characters with meaning in the filter grammar are removed, so user input
 * can never inject additional filter clauses.
 */
export function searchFilter(q: string, columns: readonly string[]): string | null {
  const term = q.replace(/[,()"'\\%*:]/g, " ").replace(/\s+/g, " ").trim();
  if (!term) return null;
  return columns.map((c) => `${c}.ilike.%${term}%`).join(",");
}

export function pageRange(query: Pick<ListQuery, "page" | "pageSize">): [number, number] {
  const from = (query.page - 1) * query.pageSize;
  return [from, from + query.pageSize - 1];
}

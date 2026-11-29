"use client";
import Link from "next/link";
import type { ColumnDef } from "@tanstack/react-table";
import { DataTable } from "@/components/data-table/data-table";
import { DateRangeFilter, FilterSelect, ResetFilters, SearchInput, TableToolbar } from "@/components/data-table/toolbar";
import { Badge } from "@/components/ui/badge";
import type { ListQuery } from "@/lib/list-params";
import { formatDateTime } from "@/lib/utils/dates";
import type { Json } from "@/types/database";
import { ACTION_LABELS, ENTITY_LABELS, entityHref } from "./labels";
import type { ActivityRow } from "./queries.server";

function Changes({ changes }: { changes: Json | null }) {
  if (!changes || typeof changes !== "object" || Array.isArray(changes)) return null;
  const entries = Object.entries(changes).slice(0, 8);
  return (
    <details className="mt-1 text-xs">
      <summary className="cursor-pointer text-muted-foreground">{entries.length} perubahan</summary>
      <ul className="mt-1 space-y-0.5 break-all font-mono text-[11px]">
        {entries.map(([key, value]) => {
          const v = value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, Json>) : null;
          return (
            <li key={key}>
              {key}: {v && "old" in v ? `${JSON.stringify(v.old)} → ${JSON.stringify(v.new)}` : JSON.stringify(value)}
            </li>
          );
        })}
      </ul>
    </details>
  );
}

const columns: ColumnDef<ActivityRow, unknown>[] = [
  { id: "created_at", header: "Waktu", cell: ({ row }) => <span className="whitespace-nowrap">{formatDateTime(row.original.createdAt)}</span> },
  { id: "actor", header: "Pengguna", cell: ({ row }) => row.original.actor ?? <span className="text-muted-foreground">Sistem</span> },
  { id: "action", header: "Aksi", cell: ({ row }) => <Badge variant="secondary">{ACTION_LABELS[row.original.action] ?? row.original.action}</Badge> },
  {
    id: "entity",
    header: "Data",
    cell: ({ row }) => {
      const r = row.original;
      const href = entityHref(r.entityType, r.entityId);
      return (
        <span className="block min-w-48">
          <span className="text-xs text-muted-foreground">{ENTITY_LABELS[r.entityType] ?? r.entityType}</span>{" "}
          {href ? (
            <Link href={href} className="text-primary hover:underline">
              {r.entityLabel}
            </Link>
          ) : (
            r.entityLabel
          )}
          {r.summary ? <span className="block text-sm">{r.summary}</span> : null}
          <Changes changes={r.changes} />
        </span>
      );
    },
  },
];

export function ActivityTable({ rows, total, query, users }: { rows: ActivityRow[]; total: number; query: ListQuery; users: { id: string; name: string }[] }) {
  return (
    <DataTable
      columns={columns}
      data={rows}
      total={total}
      query={query}
      sortable={["created_at"]}
      getRowId={(r) => r.id}
      empty={{ title: "Tidak ada aktivitas", description: "Ubah filter untuk melihat aktivitas lain." }}
      toolbar={
        <TableToolbar>
          <SearchInput placeholder="Cari nomor, nama, ringkasan…" />
          <FilterSelect param="entity" label="Data" options={Object.entries(ENTITY_LABELS).map(([value, label]) => ({ value, label }))} />
          <FilterSelect param="actor" label="Pengguna" options={users.map((u) => ({ value: u.id, label: u.name }))} />
          <DateRangeFilter />
          <ResetFilters params={["q", "entity", "actor", "from", "to"]} />
        </TableToolbar>
      }
    />
  );
}

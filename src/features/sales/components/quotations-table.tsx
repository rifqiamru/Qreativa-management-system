"use client";
import type { ColumnDef } from "@tanstack/react-table";
import { DataTable } from "@/components/data-table/data-table";
import { DateRangeFilter, FilterSelect, ResetFilters, SearchInput, TableToolbar } from "@/components/data-table/toolbar";
import { QuotationStatusBadge } from "@/components/shared/status-badges";
import type { ListQuery } from "@/lib/list-params";
import { cn } from "@/lib/utils/cn";
import { formatDate } from "@/lib/utils/dates";
import { formatRupiah } from "@/lib/utils/money";
import { QUOTATION_STATUSES } from "../constants";
import type { QuotationRow } from "../queries.server";

const columns: ColumnDef<QuotationRow, unknown>[] = [
  {
    id: "number",
    header: "Nomor",
    cell: ({ row }) => (
      <span className="block min-w-40">
        <span className="block">{row.original.number}</span>
        <span className="block max-w-64 truncate text-xs font-normal text-muted-foreground">{row.original.title}</span>
      </span>
    ),
  },
  { id: "customer", header: "Pelanggan", cell: ({ row }) => row.original.customer },
  { id: "quotation_date", header: "Tanggal", cell: ({ row }) => formatDate(row.original.quotationDate) },
  { id: "valid_until", header: "Berlaku s/d", cell: ({ row }) => <span className={cn(row.original.expired && "text-destructive")}>{formatDate(row.original.validUntil)}</span> },
  { id: "status", header: "Status", cell: ({ row }) => <QuotationStatusBadge status={row.original.status} expired={row.original.expired} /> },
  { id: "grand_total", header: "Total", meta: { className: "text-right tabular-nums" }, cell: ({ row }) => formatRupiah(row.original.grandTotal) },
  { id: "assignee", header: "PIC", cell: ({ row }) => row.original.assignee ?? "—" },
];

export function QuotationsTable({ rows, total, query }: { rows: QuotationRow[]; total: number; query: ListQuery }) {
  return (
    <DataTable
      columns={columns}
      data={rows}
      total={total}
      query={query}
      sortable={["number", "quotation_date", "valid_until", "grand_total"]}
      getRowId={(r) => r.id}
      rowHref={(r) => `/quotations/${r.id}`}
      empty={{ title: "Belum ada quotation", description: "Buat penawaran harga untuk pelanggan." }}
      toolbar={
        <TableToolbar>
          <SearchInput placeholder="Cari nomor atau judul…" />
          <FilterSelect param="status" label="Status" options={QUOTATION_STATUSES} />
          <FilterSelect param="expired" label="Masa berlaku" options={[{ value: "1", label: "Kedaluwarsa" }]} />
          <DateRangeFilter />
          <ResetFilters params={["q", "status", "expired", "from", "to"]} />
        </TableToolbar>
      }
    />
  );
}

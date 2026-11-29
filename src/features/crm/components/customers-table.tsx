"use client";
import type { ColumnDef } from "@tanstack/react-table";
import { DataTable } from "@/components/data-table/data-table";
import { FilterSelect, ResetFilters, SearchInput, TableToolbar } from "@/components/data-table/toolbar";
import { Badge } from "@/components/ui/badge";
import type { ListQuery } from "@/lib/list-params";
import { formatRupiah } from "@/lib/utils/money";
import { CUSTOMER_TYPES, labelOf } from "../constants";
import type { CustomerRow } from "../queries.server";

const columns: ColumnDef<CustomerRow, unknown>[] = [
  {
    id: "name",
    header: "Pelanggan",
    cell: ({ row }) => (
      <span className="block min-w-44">
        <span className="block">{row.original.name}</span>
        <span className="block text-xs font-normal text-muted-foreground">{row.original.number}</span>
      </span>
    ),
  },
  { id: "type", header: "Jenis", cell: ({ row }) => <Badge variant="secondary">{labelOf(CUSTOMER_TYPES, row.original.customerType)}</Badge> },
  {
    id: "contact",
    header: "Kontak",
    cell: ({ row }) => (
      <span className="block text-sm">
        <span className="block">{row.original.whatsapp ?? "—"}</span>
        <span className="block text-xs text-muted-foreground">{row.original.email ?? ""}</span>
      </span>
    ),
  },
  { id: "city", header: "Kota", cell: ({ row }) => row.original.city ?? "—" },
  { id: "orders", header: "Pesanan", meta: { className: "text-right" }, cell: ({ row }) => row.original.orderCount },
  { id: "value", header: "Total transaksi", meta: { className: "text-right tabular-nums" }, cell: ({ row }) => formatRupiah(row.original.totalOrderValue) },
  {
    id: "outstanding",
    header: "Piutang",
    meta: { className: "text-right tabular-nums" },
    cell: ({ row }) => (row.original.outstanding > 0 ? <span className="text-warning-foreground">{formatRupiah(row.original.outstanding)}</span> : "—"),
  },
  { id: "manager", header: "Account manager", cell: ({ row }) => row.original.accountManager ?? "—" },
];

export function CustomersTable({ rows, total, query }: { rows: CustomerRow[]; total: number; query: ListQuery }) {
  return (
    <DataTable
      columns={columns}
      data={rows}
      total={total}
      query={query}
      sortable={["name", "city"]}
      getRowId={(r) => r.id}
      rowHref={(r) => `/customers/${r.id}`}
      empty={{ title: "Belum ada pelanggan", description: "Tambahkan pelanggan baru atau ubah filter pencarian." }}
      toolbar={
        <TableToolbar>
          <SearchInput placeholder="Cari nama, nomor, WA, email…" />
          <FilterSelect param="type" label="Jenis" options={CUSTOMER_TYPES} />
          <FilterSelect param="status" label="Status" options={[{ value: "archived", label: "Diarsipkan" }]} />
          <ResetFilters params={["q", "type", "status"]} />
        </TableToolbar>
      }
    />
  );
}

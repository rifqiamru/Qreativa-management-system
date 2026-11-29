"use client";
import type { ColumnDef } from "@tanstack/react-table";
import { AlertTriangle } from "lucide-react";
import { DataTable } from "@/components/data-table/data-table";
import { DateRangeFilter, FilterSelect, ResetFilters, SearchInput, TableToolbar } from "@/components/data-table/toolbar";
import { OrderStatusBadge } from "@/components/shared/status-badges";
import type { ListQuery } from "@/lib/list-params";
import { formatDate } from "@/lib/utils/dates";
import { formatRupiah } from "@/lib/utils/money";
import { ORDER_STATUSES } from "../constants";
import type { OrderRow } from "../queries.server";

export function OrdersTable({ rows, total, query, showMoney }: { rows: OrderRow[]; total: number; query: ListQuery; showMoney: boolean }) {
  const columns: ColumnDef<OrderRow, unknown>[] = [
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
    { id: "order_date", header: "Tanggal", cell: ({ row }) => formatDate(row.original.orderDate) },
    {
      id: "deadline",
      header: "Deadline",
      cell: ({ row }) =>
        row.original.overdue ? (
          <span className="inline-flex items-center gap-1 font-medium text-destructive">
            <AlertTriangle className="size-3.5" /> {formatDate(row.original.deadline)}
          </span>
        ) : (
          formatDate(row.original.deadline)
        ),
    },
    { id: "status", header: "Status", cell: ({ row }) => <OrderStatusBadge status={row.original.status} /> },
    { id: "grand_total", header: "Total", meta: { className: "text-right tabular-nums" }, cell: ({ row }) => formatRupiah(row.original.grandTotal) },
  ];
  if (showMoney) {
    columns.push({
      id: "balance_due",
      header: "Sisa tagihan",
      meta: { className: "text-right tabular-nums" },
      cell: ({ row }) => (row.original.balanceDue > 0 && row.original.status !== "cancelled" ? <span className="text-warning-foreground">{formatRupiah(row.original.balanceDue)}</span> : <span className="text-success">Lunas</span>),
    });
  }
  columns.push({ id: "assignee", header: "PIC", cell: ({ row }) => row.original.assignee ?? "—" });

  return (
    <DataTable
      columns={columns}
      data={rows}
      total={total}
      query={query}
      sortable={["number", "order_date", "deadline", "grand_total", ...(showMoney ? ["balance_due"] : [])]}
      getRowId={(r) => r.id}
      rowHref={(r) => `/orders/${r.id}`}
      empty={{ title: "Belum ada pesanan", description: "Pesanan dibuat dari quotation yang disetujui atau langsung." }}
      toolbar={
        <TableToolbar>
          <SearchInput placeholder="Cari nomor atau judul…" />
          <FilterSelect param="status" label="Status" options={ORDER_STATUSES} />
          <FilterSelect
            param="view"
            label="Tampilan"
            options={[
              { value: "active", label: "Aktif (belum selesai)" },
              { value: "overdue", label: "Terlambat" },
              { value: "unpaid", label: "Belum lunas" },
            ]}
          />
          <DateRangeFilter />
          <ResetFilters params={["q", "status", "view", "from", "to"]} />
        </TableToolbar>
      }
    />
  );
}

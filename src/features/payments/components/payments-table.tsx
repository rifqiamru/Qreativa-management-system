"use client";
import Link from "next/link";
import type { ColumnDef } from "@tanstack/react-table";
import { DataTable } from "@/components/data-table/data-table";
import { DateRangeFilter, FilterSelect, ResetFilters, SearchInput, TableToolbar } from "@/components/data-table/toolbar";
import { FileLink } from "@/components/forms/file-link";
import { PaymentStatusBadge } from "@/components/shared/status-badges";
import type { ListQuery } from "@/lib/list-params";
import { formatDate } from "@/lib/utils/dates";
import { formatRupiah } from "@/lib/utils/money";
import { labelOf } from "@/features/crm/constants";
import { PAYMENT_METHODS, PAYMENT_STATUSES, PAYMENT_TYPES } from "@/features/sales/constants";
import type { PaymentRow } from "@/features/sales/queries.server";
import { PaymentActions } from "./payment-actions";

const columns: ColumnDef<PaymentRow, unknown>[] = [
  {
    id: "number",
    header: "Nomor",
    cell: ({ row }) => (
      <span className="block min-w-36">
        <span className="block font-medium">{row.original.number}</span>
        {row.original.proofPath ? <FileLink path={row.original.proofPath} className="text-xs">Lihat bukti</FileLink> : <span className="text-xs text-muted-foreground">Tanpa bukti</span>}
      </span>
    ),
  },
  {
    id: "order",
    header: "Pesanan / pelanggan",
    cell: ({ row }) => (
      <span className="block min-w-44">
        <Link href={`/orders/${row.original.orderId}`} className="text-primary hover:underline">
          {row.original.orderNumber}
        </Link>
        <span className="block text-xs text-muted-foreground">{row.original.customer}</span>
      </span>
    ),
  },
  { id: "payment_date", header: "Tanggal", cell: ({ row }) => formatDate(row.original.paymentDate) },
  {
    id: "type",
    header: "Jenis / metode",
    cell: ({ row }) => (
      <span className="block">
        {labelOf(PAYMENT_TYPES, row.original.paymentType)}
        <span className="block text-xs text-muted-foreground">
          {labelOf(PAYMENT_METHODS, row.original.method)}
          {row.original.referenceNo ? ` · ${row.original.referenceNo}` : ""}
        </span>
      </span>
    ),
  },
  {
    id: "status",
    header: "Status",
    cell: ({ row }) => (
      <span className="block">
        <PaymentStatusBadge status={row.original.status} />
        {row.original.reason ? <span className="block max-w-48 truncate text-xs text-muted-foreground">{row.original.reason}</span> : null}
      </span>
    ),
  },
  { id: "amount", header: "Nominal", meta: { className: "text-right tabular-nums font-medium" }, cell: ({ row }) => formatRupiah(row.original.amount) },
  {
    id: "actions",
    header: "",
    meta: { className: "text-right" },
    cell: ({ row }) => <PaymentActions id={row.original.id} number={row.original.number} amount={row.original.amount} status={row.original.status} />,
  },
];

export function PaymentsTable({ rows, total, query }: { rows: PaymentRow[]; total: number; query: ListQuery }) {
  return (
    <DataTable
      columns={columns}
      data={rows}
      total={total}
      query={query}
      sortable={["number", "payment_date", "amount"]}
      getRowId={(r) => r.id}
      empty={{ title: "Belum ada pembayaran", description: "Pembayaran dicatat dari halaman detail pesanan." }}
      toolbar={
        <TableToolbar>
          <SearchInput placeholder="Cari nomor, referensi, pengirim…" />
          <FilterSelect param="status" label="Status" options={PAYMENT_STATUSES} />
          <FilterSelect param="method" label="Metode" options={PAYMENT_METHODS} />
          <DateRangeFilter />
          <ResetFilters params={["q", "status", "method", "from", "to"]} />
        </TableToolbar>
      }
    />
  );
}

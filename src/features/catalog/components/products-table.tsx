"use client";
import type { ColumnDef } from "@tanstack/react-table";
import { Package, Trash2 } from "lucide-react";
import { DataTable } from "@/components/data-table/data-table";
import { FilterSelect, ResetFilters, SearchInput, TableToolbar } from "@/components/data-table/toolbar";
import { Badge } from "@/components/ui/badge";
import { ConfirmActionButton } from "@/components/forms/confirm-action-button";
import type { ListQuery } from "@/lib/list-params";
import { formatRupiah } from "@/lib/utils/money";
import { archiveProductAction } from "../actions";
import type { ProductRow } from "../queries.server";
import { ProductFormSheet } from "./product-form";

export function ProductsTable({
  rows,
  total,
  query,
  categories,
  canManage,
}: {
  rows: ProductRow[];
  total: number;
  query: ListQuery;
  categories: { id: string; name: string; isActive: boolean }[];
  canManage: boolean;
}) {
  const columns: ColumnDef<ProductRow, unknown>[] = [
    {
      id: "name",
      header: "Produk",
      cell: ({ row }) => (
        <span className="flex min-w-52 items-center gap-3">
          <span className="flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-md border bg-muted">
            {row.original.photoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element -- signed URL from private storage
              <img src={row.original.photoUrl} alt="" className="size-full object-cover" />
            ) : (
              <Package className="size-4 text-muted-foreground" aria-hidden />
            )}
          </span>
          <span>
            <span className="block font-medium">{row.original.name}</span>
            <span className="block text-xs text-muted-foreground">{row.original.sku}</span>
          </span>
        </span>
      ),
    },
    { id: "category", header: "Kategori", cell: ({ row }) => row.original.categoryName },
    { id: "unit", header: "Satuan", cell: ({ row }) => row.original.unit },
    { id: "reference_price", header: "Ref. harga", meta: { className: "text-right tabular-nums" }, cell: ({ row }) => formatRupiah(row.original.referencePrice) },
    { id: "cost", header: "Ref. HPP", meta: { className: "text-right tabular-nums" }, cell: ({ row }) => formatRupiah(row.original.referenceCost) },
    { id: "days", header: "Produksi", cell: ({ row }) => (row.original.productionDays !== null ? `${row.original.productionDays} hari` : "—") },
    { id: "status", header: "Status", cell: ({ row }) => (row.original.isActive ? <Badge variant="success">Aktif</Badge> : <Badge variant="secondary">Nonaktif</Badge>) },
  ];
  if (canManage) {
    columns.push({
      id: "actions",
      header: "",
      meta: { className: "w-24 text-right" },
      cell: ({ row }) => {
        const p = row.original;
        return (
          <span className="flex justify-end gap-1">
            <ProductFormSheet
              trigger="edit"
              categories={categories}
              photoUrl={p.photoUrl}
              initial={{
                id: p.id, sku: p.sku, name: p.name, categoryId: p.categoryId, description: p.description ?? "", unit: p.unit, referencePrice: p.referencePrice,
                referenceCost: p.referenceCost, materialNotes: p.materialNotes ?? "", productionDays: p.productionDays, minOrderQty: p.minOrderQty,
                photoPath: p.photoPath ?? "", isActive: p.isActive,
              }}
            />
            <ConfirmActionButton
              variant="ghost"
              size="icon-sm"
              aria-label="Hapus produk"
              title={`Hapus ${p.name} dari katalog?`}
              description="Quotation dan pesanan lama tetap menyimpan nama & harga item masing-masing."
              destructive
              confirmLabel="Hapus"
              action={() => archiveProductAction(p.id)}
            >
              <Trash2 />
            </ConfirmActionButton>
          </span>
        );
      },
    });
  }

  return (
    <DataTable
      columns={columns}
      data={rows}
      total={total}
      query={query}
      sortable={["name", "reference_price"]}
      getRowId={(r) => r.id}
      empty={{ title: "Belum ada produk", description: "Tambahkan produk dan layanan sebagai referensi penawaran." }}
      toolbar={
        <TableToolbar>
          <SearchInput placeholder="Cari nama atau SKU…" />
          <FilterSelect param="category" label="Kategori" options={categories.map((c) => ({ value: c.id, label: c.name }))} />
          <FilterSelect param="status" label="Status" options={[{ value: "active", label: "Aktif" }, { value: "inactive", label: "Nonaktif" }]} />
          <ResetFilters params={["q", "category", "status"]} />
        </TableToolbar>
      }
    />
  );
}

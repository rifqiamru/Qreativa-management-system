"use client";
import Link from "next/link";
import { flexRender, getCoreRowModel, useReactTable, type ColumnDef, type SortingState } from "@tanstack/react-table";
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { NativeSelect } from "@/components/ui/input";
import { EmptyState } from "@/components/ui/states";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { cn } from "@/lib/utils/cn";
import { formatNumber } from "@/lib/utils/money";
import { PAGE_SIZES, type ListQuery } from "@/lib/list-params";
import { useUrlState } from "./use-url-state";

export interface DataTableProps<T> {
  columns: ColumnDef<T, unknown>[];
  data: T[];
  total: number;
  query: ListQuery;
  /** Column ids the server can sort by. */
  sortable?: readonly string[];
  rowHref?: (row: T) => string;
  getRowId?: (row: T) => string;
  empty?: { title: string; description?: string; action?: React.ReactNode };
  toolbar?: React.ReactNode;
}

/** Server-paginated, server-sorted table driven by URL search params. */
export function DataTable<T>({ columns, data, total, query, sortable = [], rowHref, getRowId, empty, toolbar }: DataTableProps<T>) {
  const { setParams, pending } = useUrlState();
  const sorting: SortingState = [{ id: query.sort, desc: query.dir === "desc" }];
  const pageCount = Math.max(1, Math.ceil(total / query.pageSize));

  // TanStack Table is not React-Compiler-memoizable; the component is intentionally left unoptimized.
  // eslint-disable-next-line react-hooks/incompatible-library
  const table = useReactTable({
    data,
    columns,
    getRowId,
    state: { sorting },
    manualSorting: true,
    manualPagination: true,
    pageCount,
    enableSortingRemoval: false,
    getCoreRowModel: getCoreRowModel(),
    onSortingChange: (updater) => {
      const next = typeof updater === "function" ? updater(sorting) : updater;
      const s = next[0];
      if (s) setParams({ sort: s.id, dir: s.desc ? "desc" : "asc" });
    },
  });

  const from = total === 0 ? 0 : (query.page - 1) * query.pageSize + 1;
  const to = Math.min(total, query.page * query.pageSize);

  return (
    <div className="space-y-3">
      {toolbar}
      <div className={cn("overflow-hidden rounded-xl border bg-card transition-opacity", pending && "opacity-60")} aria-busy={pending}>
        {data.length === 0 ? (
          <EmptyState className="m-3 border-0" title={empty?.title ?? "Belum ada data"} description={empty?.description} action={empty?.action} />
        ) : (
          <Table>
            <TableHeader>
              {table.getHeaderGroups().map((hg) => (
                <TableRow key={hg.id} className="hover:bg-transparent">
                  {hg.headers.map((header) => {
                    const canSort = sortable.includes(header.column.id);
                    const dir = header.column.getIsSorted();
                    return (
                      <TableHead key={header.id} className={cn(header.column.columnDef.meta?.className)}>
                        {header.isPlaceholder ? null : canSort ? (
                          <button
                            type="button"
                            className="inline-flex items-center gap-1 uppercase hover:text-foreground"
                            onClick={() => setParams({ sort: header.column.id, dir: dir === "desc" ? "asc" : "desc" })}
                          >
                            {flexRender(header.column.columnDef.header, header.getContext())}
                            {dir === "asc" ? <ArrowUp className="size-3" /> : dir === "desc" ? <ArrowDown className="size-3" /> : <ArrowUpDown className="size-3 opacity-50" />}
                          </button>
                        ) : (
                          flexRender(header.column.columnDef.header, header.getContext())
                        )}
                      </TableHead>
                    );
                  })}
                </TableRow>
              ))}
            </TableHeader>
            <TableBody>
              {table.getRowModel().rows.map((row) => {
                const href = rowHref?.(row.original);
                return (
                  <TableRow key={row.id} className={cn(href && "cursor-pointer")}>
                    {row.getVisibleCells().map((cell, index) => (
                      <TableCell key={cell.id} className={cn(cell.column.columnDef.meta?.className)}>
                        {href && index === 0 ? (
                          <Link href={href} className="font-medium text-foreground hover:text-primary hover:underline">
                            {flexRender(cell.column.columnDef.cell, cell.getContext())}
                          </Link>
                        ) : (
                          flexRender(cell.column.columnDef.cell, cell.getContext())
                        )}
                      </TableCell>
                    ))}
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        )}
      </div>
      <div className="flex flex-col items-center justify-between gap-2 text-sm text-muted-foreground sm:flex-row">
        <p>
          {total === 0 ? "Tidak ada data" : `Menampilkan ${formatNumber(from)}–${formatNumber(to)} dari ${formatNumber(total)}`}
        </p>
        <div className="flex items-center gap-2">
          <NativeSelect
            aria-label="Baris per halaman"
            className="h-8 w-20 py-0 text-xs"
            value={query.pageSize}
            onChange={(e) => setParams({ size: e.target.value })}
          >
            {PAGE_SIZES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </NativeSelect>
          <Button
            variant="outline"
            size="icon-sm"
            aria-label="Halaman sebelumnya"
            disabled={query.page <= 1 || pending}
            onClick={() => setParams({ page: String(query.page - 1) }, { resetPage: false })}
          >
            <ChevronLeft />
          </Button>
          <span className="min-w-16 text-center tabular-nums">
            {query.page} / {pageCount}
          </span>
          <Button
            variant="outline"
            size="icon-sm"
            aria-label="Halaman berikutnya"
            disabled={query.page >= pageCount || pending}
            onClick={() => setParams({ page: String(query.page + 1) }, { resetPage: false })}
          >
            <ChevronRight />
          </Button>
        </div>
      </div>
    </div>
  );
}

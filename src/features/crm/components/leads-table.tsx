"use client";
import type { ColumnDef } from "@tanstack/react-table";
import { DataTable } from "@/components/data-table/data-table";
import { FilterSelect, ResetFilters, SearchInput, TableToolbar } from "@/components/data-table/toolbar";
import { useUrlState } from "@/components/data-table/use-url-state";
import { Badge } from "@/components/ui/badge";
import { LeadStageBadge } from "@/components/shared/status-badges";
import type { ListQuery } from "@/lib/list-params";
import { cn } from "@/lib/utils/cn";
import { formatDate, formatDateTime } from "@/lib/utils/dates";
import { formatRupiah } from "@/lib/utils/money";
import { LEAD_SOURCES, LEAD_STAGES, labelOf, type LeadStage } from "../constants";
import type { LeadRow } from "../queries.server";

const columns: ColumnDef<LeadRow, unknown>[] = [
  {
    id: "name",
    header: "Prospek",
    cell: ({ row }) => (
      <span className="block min-w-40">
        <span className="block">{row.original.name}</span>
        <span className="block text-xs font-normal text-muted-foreground">
          {row.original.companyName ? `${row.original.companyName} · ` : ""}
          {row.original.number}
        </span>
      </span>
    ),
  },
  {
    id: "stage",
    header: "Tahap",
    cell: ({ row }) => (
      <span className="flex flex-wrap gap-1">
        <LeadStageBadge stage={row.original.stage} />
        {row.original.converted ? <Badge variant="teal">Pelanggan</Badge> : null}
      </span>
    ),
  },
  { id: "source", header: "Sumber", cell: ({ row }) => labelOf(LEAD_SOURCES, row.original.source) },
  { id: "estimated_budget", header: "Anggaran", meta: { className: "text-right tabular-nums" }, cell: ({ row }) => (row.original.estimatedBudget ? formatRupiah(row.original.estimatedBudget) : "—") },
  { id: "target_date", header: "Target", cell: ({ row }) => formatDate(row.original.targetDate) },
  {
    id: "next_follow_up_at",
    header: "Follow-up",
    cell: ({ row }) => {
      const at = row.original.nextFollowUpAt;
      if (!at) return "—";
      const due = new Date(at).getTime() <= Date.now() && !["won", "lost"].includes(row.original.stage);
      return <span className={cn(due && "font-medium text-destructive")}>{formatDateTime(at)}</span>;
    },
  },
  { id: "assignee", header: "PIC", cell: ({ row }) => row.original.assignee ?? "—" },
];

function StageSummary({ counts }: { counts: Partial<Record<LeadStage, number>> }) {
  const { params, setParams } = useUrlState();
  const current = params.get("stage");
  return (
    <div className="flex gap-2 overflow-x-auto pb-1">
      {LEAD_STAGES.map((s) => (
        <button
          key={s.value}
          type="button"
          onClick={() => setParams({ stage: current === s.value ? null : s.value })}
          className={cn(
            "flex min-w-28 flex-col rounded-lg border bg-card px-3 py-2 text-left transition-colors hover:border-primary/50",
            current === s.value && "border-primary ring-1 ring-primary",
          )}
          aria-pressed={current === s.value}
        >
          <span className="text-xs text-muted-foreground">{s.label}</span>
          <span className="text-lg font-semibold tabular-nums">{counts[s.value] ?? 0}</span>
        </button>
      ))}
    </div>
  );
}

export function LeadsTable({ rows, total, query, stageCounts }: { rows: LeadRow[]; total: number; query: ListQuery; stageCounts: Partial<Record<LeadStage, number>> }) {
  return (
    <div className="space-y-3">
      <StageSummary counts={stageCounts} />
      <DataTable
        columns={columns}
        data={rows}
        total={total}
        query={query}
        sortable={["name", "estimated_budget", "target_date", "next_follow_up_at"]}
        getRowId={(r) => r.id}
        rowHref={(r) => `/leads/${r.id}`}
        empty={{ title: "Belum ada prospek", description: "Catat setiap calon pelanggan agar follow-up tidak terlewat." }}
        toolbar={
          <TableToolbar>
            <SearchInput placeholder="Cari nama, instansi, WA, kebutuhan…" />
            <FilterSelect param="source" label="Sumber" options={LEAD_SOURCES} />
            <FilterSelect param="owner" label="PIC" options={[{ value: "me", label: "Saya" }]} />
            <FilterSelect param="status" label="Arsip" options={[{ value: "archived", label: "Diarsipkan" }]} />
            <ResetFilters params={["q", "source", "owner", "stage", "status"]} />
          </TableToolbar>
        }
      />
    </div>
  );
}

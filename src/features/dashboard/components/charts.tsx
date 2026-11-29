"use client";
import { useState } from "react";
import { Bar, BarChart, CartesianGrid, LabelList, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatMonth, formatShortDate } from "@/lib/utils/dates";
import { formatCompactRupiah, formatRupiah } from "@/lib/utils/money";
import { metaOf, ORDER_STATUSES, type OrderStatus } from "@/features/sales/constants";

interface SeriesPoint {
  bucket: string;
  revenue: number | null;
  received: number | null;
}

const SERIES = [
  { key: "revenue", label: "Omzet (nilai pesanan)", color: "var(--color-chart-1)" },
  { key: "received", label: "Pembayaran diterima", color: "var(--color-chart-2)" },
] as const;

function TooltipBox({ title, rows }: { title: string; rows: { label: string; value: string; color?: string }[] }) {
  return (
    <div className="rounded-lg border bg-popover px-3 py-2 text-xs shadow-lg">
      <p className="mb-1 font-medium text-foreground">{title}</p>
      {rows.map((r) => (
        <p key={r.label} className="flex items-center gap-2 text-muted-foreground">
          {r.color ? <span className="size-2 rounded-full" style={{ background: r.color }} aria-hidden /> : null}
          {r.label}: <span className="ml-auto font-medium tabular-nums text-foreground">{r.value}</span>
        </p>
      ))}
    </div>
  );
}

/** Two money series on ONE axis (same unit), crosshair tooltip, legend + table view. */
export function SalesChart({ data, granularity }: { data: SeriesPoint[]; granularity: "day" | "month" }) {
  const [table, setTable] = useState(false);
  const series = SERIES.filter((s) => data.some((d) => d[s.key] !== null));
  const fmt = (b: string) => (granularity === "month" ? formatMonth(b) : formatShortDate(b));
  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <ul className="flex flex-wrap gap-4 text-xs text-muted-foreground" aria-label="Legenda">
          {series.map((s) => (
            <li key={s.key} className="flex items-center gap-1.5">
              <span className="h-0.5 w-4 rounded" style={{ background: s.color }} aria-hidden />
              {s.label}
            </li>
          ))}
        </ul>
        <Button variant="ghost" size="sm" onClick={() => setTable((t) => !t)}>
          {table ? "Lihat grafik" : "Lihat tabel"}
        </Button>
      </div>
      {table ? (
        <div className="max-h-72 overflow-y-auto rounded-lg border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Periode</TableHead>
                {series.map((s) => (
                  <TableHead key={s.key} className="text-right">
                    {s.label}
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.map((d) => (
                <TableRow key={d.bucket}>
                  <TableCell>{fmt(d.bucket)}</TableCell>
                  {series.map((s) => (
                    <TableCell key={s.key} className="text-right tabular-nums">
                      {formatRupiah(d[s.key] ?? 0)}
                    </TableCell>
                  ))}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      ) : (
        <div className="h-72" role="img" aria-label="Grafik omzet dan pembayaran diterima per periode">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={data} margin={{ top: 8, right: 12, bottom: 0, left: 4 }}>
              <CartesianGrid stroke="var(--color-border)" strokeDasharray="0" vertical={false} />
              <XAxis dataKey="bucket" tickFormatter={fmt} tick={{ fontSize: 11, fill: "var(--color-muted-foreground)" }} axisLine={false} tickLine={false} minTickGap={24} />
              <YAxis tickFormatter={(v: number) => formatCompactRupiah(v)} tick={{ fontSize: 11, fill: "var(--color-muted-foreground)" }} axisLine={false} tickLine={false} width={72} />
              <Tooltip
                cursor={{ stroke: "var(--color-muted-foreground)", strokeWidth: 1, strokeDasharray: "3 3" }}
                content={({ active, payload, label }) =>
                  active && payload?.length ? (
                    <TooltipBox
                      title={fmt(String(label))}
                      rows={series.map((s) => ({ label: s.label, color: s.color, value: formatRupiah(Number(payload.find((p) => p.dataKey === s.key)?.value ?? 0)) }))}
                    />
                  ) : null
                }
              />
              {series.map((s) => (
                <Line key={s.key} type="monotone" dataKey={s.key} name={s.label} stroke={s.color} strokeWidth={2} dot={false} activeDot={{ r: 4, strokeWidth: 2, stroke: "var(--color-card)" }} />
              ))}
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}

/** Order count per status: one magnitude series → one hue, sorted bars, direct value labels. */
export function StatusChart({ data }: { data: { status: string; count: number }[] }) {
  const rows = data.map((d) => ({ ...d, label: metaOf(ORDER_STATUSES, d.status as OrderStatus).label }));
  if (rows.length === 0) return <p className="py-10 text-center text-sm text-muted-foreground">Belum ada pesanan pada periode ini.</p>;
  return (
    <div style={{ height: Math.max(160, rows.length * 34) }} role="img" aria-label="Jumlah pesanan per status">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={rows} layout="vertical" margin={{ top: 0, right: 32, bottom: 0, left: 0 }} barCategoryGap={6}>
          <XAxis type="number" hide allowDecimals={false} />
          <YAxis type="category" dataKey="label" width={112} tick={{ fontSize: 12, fill: "var(--color-muted-foreground)" }} axisLine={false} tickLine={false} />
          <Tooltip
            cursor={{ fill: "var(--color-muted)" }}
            content={({ active, payload }) =>
              active && payload?.[0] ? <TooltipBox title={String(payload[0].payload.label)} rows={[{ label: "Pesanan", value: String(payload[0].value) }]} /> : null
            }
          />
          <Bar dataKey="count" fill="var(--color-chart-1)" radius={[0, 4, 4, 0]} maxBarSize={20}>
            <LabelList dataKey="count" position="right" style={{ fontSize: 12, fill: "var(--color-foreground)" }} />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import { AlertTriangle, BadgeDollarSign, CircleDollarSign, Clock, Factory, FileWarning, Magnet, PackagePlus, ReceiptText, ShoppingCart, TrendingUp, Wallet } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState, ErrorState, PageHeader } from "@/components/ui/states";
import { Stat } from "@/components/ui/stat";
import { OrderStatusBadge } from "@/components/shared/status-badges";
import { requirePage } from "@/lib/auth/session";
import { firstParam, type SearchParams } from "@/lib/list-params";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { formatDate, formatDateTime } from "@/lib/utils/dates";
import { formatNumber, formatRupiah } from "@/lib/utils/money";
import { ACTION_LABELS, ENTITY_LABELS, entityHref } from "@/features/activity/labels";
import { SalesChart, StatusChart } from "@/features/dashboard/components/charts";
import { PeriodFilter } from "@/features/dashboard/components/period-filter";
import { resolvePeriod } from "@/features/dashboard/period";
import { dashboardSchema } from "@/features/dashboard/types";
import type { OrderStatus } from "@/features/sales/constants";

export const metadata: Metadata = { title: "Dashboard" };

const REASONS = {
  overdue: { label: "Terlambat", variant: "destructive" },
  due_soon: { label: "Deadline ≤ 3 hari", variant: "warning" },
  awaiting_payment: { label: "Menunggu DP", variant: "warning" },
  draft: { label: "Masih draft", variant: "secondary" },
  on_hold: { label: "Ditahan", variant: "secondary" },
} as const;

export default async function DashboardPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const session = await requirePage("dashboard.view");
  const sp = await searchParams;
  const period = resolvePeriod({ period: firstParam(sp.period), from: firstParam(sp.from), to: firstParam(sp.to) });
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("dashboard_summary", { p_from: period.from, p_to: period.to });
  const parsed = error ? null : dashboardSchema.safeParse(data);

  const header = (
    <PageHeader
      title={`Halo, ${session.fullName.split(" ")[0]}`}
      description={`Ringkasan ${formatDate(period.from)} – ${formatDate(period.to)}`}
      actions={<PeriodFilter preset={period.preset} from={period.from} to={period.to} />}
    />
  );
  if (!parsed?.success) {
    if (error) console.error("[dashboard]", error);
    return (
      <>
        {header}
        <ErrorState message="Ringkasan dashboard tidak dapat dimuat. Muat ulang halaman atau coba periode lain." />
      </>
    );
  }
  const d = parsed.data;

  return (
    <>
      {header}
      {d.orders ? (
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
          <Stat label="Total pesanan" value={formatNumber(d.orders.total)} icon={ShoppingCart} tone="brand" hint={`${d.orders.completed_in_period} selesai · ${d.orders.cancelled_in_period} batal`} />
          <Stat label="Pesanan baru" value={formatNumber(d.orders.new)} icon={PackagePlus} hint="Draft, menunggu DP & dikonfirmasi" />
          <Stat label="Dalam proses" value={formatNumber(d.orders.in_process)} icon={Factory} tone="teal" hint="Desain hingga pengiriman" />
          <Stat label="Menunggu pembayaran" value={formatNumber(d.orders.awaiting_payment)} icon={Clock} tone="warning" />
          <Stat label="Terlambat" value={formatNumber(d.orders.overdue)} icon={AlertTriangle} tone={d.orders.overdue > 0 ? "danger" : "default"} hint="Melewati deadline" />
        </div>
      ) : null}
      {d.revenue !== null || d.payments_received !== null || d.estimated_profit !== null ? (
        <div className="mt-3 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
          {d.revenue !== null ? <Stat label="Total omzet" value={formatRupiah(d.revenue)} icon={TrendingUp} tone="brand" hint="Nilai pesanan (tanpa draft & batal)" /> : null}
          {d.payments_received !== null ? <Stat label="Pembayaran diterima" value={formatRupiah(d.payments_received)} icon={Wallet} tone="teal" hint={d.pending_payments ? `${d.pending_payments.count} pending (${formatRupiah(d.pending_payments.amount)}) belum dihitung` : undefined} /> : null}
          {d.receivables !== null ? <Stat label="Piutang pelanggan" value={formatRupiah(d.receivables)} icon={ReceiptText} tone="warning" hint="Sisa tagihan pesanan aktif" /> : null}
          {d.estimated_profit !== null ? <Stat label="Estimasi keuntungan" value={formatRupiah(d.estimated_profit)} icon={CircleDollarSign} tone="teal" hint="Pendapatan bersih − estimasi HPP" /> : null}
          {d.expenses !== null ? <Stat label="Pengeluaran (biaya aktual)" value={formatRupiah(d.expenses)} icon={BadgeDollarSign} hint="Biaya aktual pesanan" /> : null}
        </div>
      ) : null}

      <div className="mt-4 grid gap-4 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader>
            <CardTitle>Grafik penjualan</CardTitle>
            <CardDescription>Per {d.period.granularity === "month" ? "bulan" : "hari"} · tanggal pesanan & tanggal bayar</CardDescription>
          </CardHeader>
          <CardContent>
            <SalesChart data={d.sales_series} granularity={d.period.granularity} />
          </CardContent>
        </Card>
        {d.status_breakdown ? (
          <Card>
            <CardHeader>
              <CardTitle>Status pesanan</CardTitle>
              <CardDescription>Pesanan dengan tanggal dalam periode</CardDescription>
            </CardHeader>
            <CardContent>
              <StatusChart data={d.status_breakdown} />
            </CardContent>
          </Card>
        ) : null}
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-3">
        {d.follow_ups ? (
          <Card className="xl:col-span-2">
            <CardHeader>
              <CardTitle>Perlu ditindaklanjuti</CardTitle>
              <CardDescription>Terlambat, mendekati deadline, menunggu DP, atau ditahan</CardDescription>
            </CardHeader>
            <CardContent>
              {d.follow_ups.length === 0 ? (
                <EmptyState icon={FileWarning} title="Semua aman" description="Tidak ada pesanan yang perlu tindak lanjut." />
              ) : (
                <ul className="divide-y">
                  {d.follow_ups.map((f) => (
                    <li key={f.id}>
                      <Link href={`/orders/${f.id}`} className="flex flex-col gap-1 py-2.5 hover:bg-muted/50 sm:flex-row sm:items-center sm:justify-between sm:px-2">
                        <span className="min-w-0">
                          <span className="block font-medium">
                            {f.number} · <span className="font-normal">{f.title}</span>
                          </span>
                          <span className="block text-xs text-muted-foreground">
                            {f.customer} · deadline {formatDate(f.deadline)}
                            {f.balance_due ? ` · sisa ${formatRupiah(f.balance_due)}` : ""}
                          </span>
                        </span>
                        <span className="flex shrink-0 gap-1">
                          <Badge variant={REASONS[f.reason].variant}>{REASONS[f.reason].label}</Badge>
                          <OrderStatusBadge status={f.status as OrderStatus} />
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        ) : null}
        <div className="space-y-4">
          {d.leads ? (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Magnet className="size-4 text-brand" /> Prospek
                </CardTitle>
              </CardHeader>
              <CardContent className="grid grid-cols-3 gap-2 text-center">
                <Link href="/leads" className="rounded-lg bg-muted p-2 hover:bg-muted/70">
                  <p className="text-lg font-semibold">{d.leads.open}</p>
                  <p className="text-xs text-muted-foreground">Terbuka</p>
                </Link>
                <Link href="/leads?sort=next_follow_up_at&dir=asc" className="rounded-lg bg-muted p-2 hover:bg-muted/70">
                  <p className={d.leads.follow_up_due > 0 ? "text-lg font-semibold text-destructive" : "text-lg font-semibold"}>{d.leads.follow_up_due}</p>
                  <p className="text-xs text-muted-foreground">Follow-up</p>
                </Link>
                <Link href="/leads?stage=won" className="rounded-lg bg-muted p-2 hover:bg-muted/70">
                  <p className="text-lg font-semibold text-success">{d.leads.won_in_period}</p>
                  <p className="text-xs text-muted-foreground">Won</p>
                </Link>
              </CardContent>
            </Card>
          ) : null}
          {d.recent_activity ? (
            <Card>
              <CardHeader className="flex-row items-center justify-between space-y-0">
                <CardTitle>Aktivitas terbaru</CardTitle>
                <Link href="/activity" className="text-sm text-primary hover:underline">
                  Semua
                </Link>
              </CardHeader>
              <CardContent>
                {d.recent_activity.length === 0 ? (
                  <p className="text-sm text-muted-foreground">Belum ada aktivitas.</p>
                ) : (
                  <ul className="space-y-3">
                    {d.recent_activity.map((a) => {
                      const href = entityHref(a.entity_type, a.entity_id);
                      return (
                        <li key={a.id} className="text-sm">
                          <p>
                            <span className="font-medium">{a.actor ?? "Sistem"}</span> {ACTION_LABELS[a.action] ?? a.action} {(ENTITY_LABELS[a.entity_type] ?? a.entity_type).toLowerCase()}{" "}
                            {href ? (
                              <Link href={href} className="text-primary hover:underline">
                                {a.entity_label}
                              </Link>
                            ) : (
                              a.entity_label
                            )}
                          </p>
                          {a.summary ? <p className="truncate text-xs text-muted-foreground">{a.summary}</p> : null}
                          <p className="text-xs text-muted-foreground">{formatDateTime(a.created_at)}</p>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </CardContent>
            </Card>
          ) : null}
        </div>
      </div>
    </>
  );
}

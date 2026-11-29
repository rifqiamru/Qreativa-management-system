import type { Metadata } from "next";
import Link from "next/link";
import { AlertTriangle, FilePen } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { DetailList, EmptyState, PageHeader } from "@/components/ui/states";
import { Stat } from "@/components/ui/stat";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { FileLink } from "@/components/forms/file-link";
import { OrderStatusBadge, PaymentStatusBadge } from "@/components/shared/status-badges";
import { can } from "@/lib/permissions";
import { requirePage } from "@/lib/auth/session";
import { formatDate, formatDateTime, todayInTz } from "@/lib/utils/dates";
import { formatRupiah } from "@/lib/utils/money";
import { labelOf } from "@/features/crm/constants";
import { RecordPaymentButton } from "@/features/payments/components/payment-form";
import { PaymentActions } from "@/features/payments/components/payment-actions";
import { DeleteOrderButton } from "@/features/sales/components/delete-order-button";
import { PAYMENT_METHODS, PAYMENT_TYPES, paymentProgress } from "@/features/sales/constants";
import { AttachmentsPanel } from "@/features/sales/components/attachments-panel";
import { CostsPanel } from "@/features/sales/components/costs-panel";
import { ItemsTable, TotalsSummary } from "@/features/sales/components/document-view";
import { OrderStatusActions, OrderWorkflow, StatusHistory } from "@/features/sales/components/order-status-panel";
import { getOrder } from "@/features/sales/queries.server";
import { getCompanyProfile } from "@/features/settings/company.server";

export const metadata: Metadata = { title: "Detail pesanan" };

export default async function OrderDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await requirePage("orders.view");
  const { id } = await params;
  const [{ order: o, history, attachments, payments, costs, financials }, company] = await Promise.all([getOrder(id, session), getCompanyProfile()]);
  const closed = o.status === "completed" || o.status === "cancelled";
  const overdue = Boolean(o.deadline && o.deadline < todayInTz() && !closed && o.status !== "draft");
  const progress = paymentProgress(o.grand_total, o.paid_amount);
  const bankAccounts = company.bankAccounts.map((b) => `${b.bank} ${b.accountNumber} a.n. ${b.accountName}`);

  return (
    <>
      <PageHeader
        eyebrow={<Link href="/orders" className="hover:underline">Orders</Link>}
        title={
          <span className="flex flex-wrap items-center gap-2">
            {o.number} <OrderStatusBadge status={o.status} />
            {o.status === "on_hold" && o.hold_from_status ? <span className="text-sm font-normal text-muted-foreground">(dari {o.hold_from_status})</span> : null}
          </span>
        }
        description={o.title}
        actions={
          <>
            {can(session, "orders.manage") && !closed ? (
              <Button asChild variant="outline">
                <Link href={`/orders/${o.id}/edit`}>
                  <FilePen /> Edit
                </Link>
              </Button>
            ) : null}
            {can(session, "orders.manage") && o.status === "draft" && (payments?.length ?? 0) === 0 ? (
              <DeleteOrderButton orderId={o.id} />
            ) : null}
          </>
        }
      />

      <Card className="mb-4">
        <CardContent className="space-y-4 pt-5 sm:pt-5">
          <OrderWorkflow status={o.status} holdFrom={o.hold_from_status} />
          {o.status === "cancelled" ? (
            <p className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
              Dibatalkan {formatDateTime(o.cancelled_at)}
              {o.canceller?.full_name ? ` oleh ${o.canceller.full_name}` : ""}: {o.cancel_reason}
            </p>
          ) : null}
          {overdue ? (
            <p className="flex items-center gap-2 rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
              <AlertTriangle className="size-4" /> Pesanan melewati deadline {formatDate(o.deadline)}.
            </p>
          ) : null}
          <OrderStatusActions orderId={o.id} status={o.status} holdFrom={o.hold_from_status} paidAmount={o.paid_amount} />
        </CardContent>
      </Card>

      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Grand total" value={formatRupiah(o.grand_total)} tone="brand" />
        <Stat label="Terbayar (terverifikasi)" value={formatRupiah(o.paid_amount)} tone="teal" hint={progress === "paid" ? "Lunas" : progress === "partial" ? "Sebagian" : "Belum ada"} />
        <Stat label="Sisa tagihan" value={formatRupiah(o.balance_due ?? 0)} tone={(o.balance_due ?? 0) > 0 && o.status !== "cancelled" ? "warning" : "default"} />
        <Stat label="Deadline" value={formatDate(o.deadline)} tone={overdue ? "danger" : "default"} hint={`Dipesan ${formatDate(o.order_date)}`} />
      </div>

      <Tabs defaultValue="items">
        <div className="overflow-x-auto">
          <TabsList>
            <TabsTrigger value="items">Item & detail</TabsTrigger>
            {payments ? <TabsTrigger value="payments">Pembayaran ({payments.length})</TabsTrigger> : null}
            {costs ? <TabsTrigger value="costs">HPP & laba</TabsTrigger> : null}
            <TabsTrigger value="files">Lampiran ({attachments.length})</TabsTrigger>
            <TabsTrigger value="history">Riwayat</TabsTrigger>
          </TabsList>
        </div>

        <TabsContent value="items">
          <div className="grid gap-4 xl:grid-cols-[1fr_22rem]">
            <Card className="overflow-hidden">
              <CardHeader>
                <CardTitle>Item pesanan</CardTitle>
              </CardHeader>
              <ItemsTable items={o.order_items} showProduction />
              <CardContent className="border-t pt-4 sm:pt-4">
                <TotalsSummary t={o} />
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle>Detail</CardTitle>
              </CardHeader>
              <CardContent>
                <DetailList
                  className="sm:grid-cols-1"
                  items={[
                    { label: "Pelanggan", value: o.customers ? <Link className="text-primary hover:underline" href={`/customers/${o.customers.id}`}>{o.customers.name}</Link> : "—" },
                    { label: "Quotation", value: o.quotations ? <Link className="text-primary hover:underline" href={`/quotations/${o.quotations.id}`}>{o.quotations.number}</Link> : "Pesanan langsung" },
                    { label: "Penanggung jawab", value: o.assignee?.full_name },
                    { label: "Alamat pengiriman", value: o.shipping_address },
                    { label: "Dikonfirmasi", value: o.confirmed_at ? formatDateTime(o.confirmed_at) : null },
                    { label: "Selesai", value: o.completed_at ? formatDateTime(o.completed_at) : null },
                  ]}
                />
                {o.customer_notes ? (
                  <div className="mt-4">
                    <p className="text-xs text-muted-foreground">Catatan pelanggan</p>
                    <p className="whitespace-pre-wrap text-sm">{o.customer_notes}</p>
                  </div>
                ) : null}
                {o.internal_notes ? (
                  <div className="mt-3 rounded-lg bg-warning/10 p-3">
                    <p className="text-xs text-warning-foreground">Catatan internal</p>
                    <p className="whitespace-pre-wrap text-sm">{o.internal_notes}</p>
                  </div>
                ) : null}
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {payments ? (
          <TabsContent value="payments">
            <Card className="overflow-hidden">
              <CardHeader className="flex-row items-center justify-between space-y-0">
                <CardTitle>Pembayaran</CardTitle>
                {can(session, "payments.create") && !["draft", "cancelled"].includes(o.status) ? (
                  <RecordPaymentButton orderId={o.id} balanceDue={o.balance_due ?? 0} hasVerified={o.paid_amount > 0} bankAccounts={bankAccounts} />
                ) : null}
              </CardHeader>
              {o.status === "draft" ? <CardContent><p className="text-sm text-muted-foreground">Ubah status ke &quot;Menunggu DP&quot; untuk mulai mencatat pembayaran.</p></CardContent> : null}
              {payments.length === 0 ? (
                <CardContent>
                  <EmptyState title="Belum ada pembayaran" description="Pembayaran pending tidak dihitung sebagai uang diterima sampai diverifikasi." />
                </CardContent>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow className="hover:bg-transparent">
                      <TableHead>Nomor</TableHead>
                      <TableHead>Tanggal</TableHead>
                      <TableHead>Jenis / metode</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Nominal</TableHead>
                      <TableHead className="text-right">Aksi</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {payments.map((p) => (
                      <TableRow key={p.id} className="align-top">
                        <TableCell>
                          <p className="font-medium">{p.number}</p>
                          {p.proof_path ? <FileLink path={p.proof_path} className="text-xs">Bukti</FileLink> : null}
                        </TableCell>
                        <TableCell>{formatDate(p.payment_date)}</TableCell>
                        <TableCell>
                          {labelOf(PAYMENT_TYPES, p.payment_type)}
                          <span className="block text-xs text-muted-foreground">
                            {labelOf(PAYMENT_METHODS, p.method)}
                            {p.reference_no ? ` · ${p.reference_no}` : ""}
                          </span>
                        </TableCell>
                        <TableCell>
                          <PaymentStatusBadge status={p.status} />
                          <span className="block text-xs text-muted-foreground">
                            {p.status === "verified" && p.verifier?.full_name ? `oleh ${p.verifier.full_name}` : (p.rejection_reason ?? p.refund_reason ?? "")}
                          </span>
                        </TableCell>
                        <TableCell className="text-right font-medium tabular-nums">{formatRupiah(p.amount)}</TableCell>
                        <TableCell className="text-right">
                          <PaymentActions id={p.id} number={p.number} amount={p.amount} status={p.status} />
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </Card>
          </TabsContent>
        ) : null}

        {costs ? (
          <TabsContent value="costs">
            <CostsPanel
              orderId={o.id}
              costs={costs}
              financials={financials}
              items={o.order_items.map((i) => ({ id: i.id, name: i.name }))}
              canManage={can(session, "costs.manage")}
              locked={o.status === "cancelled"}
            />
          </TabsContent>
        ) : null}

        <TabsContent value="files">
          <AttachmentsPanel orderId={o.id} attachments={attachments} canManage={can(session, "orders.manage") && o.status !== "cancelled"} />
        </TabsContent>

        <TabsContent value="history">
          <StatusHistory
            entries={history.map((h) => ({ id: h.id, from: h.from_status, to: h.to_status, note: h.note, at: h.changed_at, actor: h.actor?.full_name ?? null }))}
          />
        </TabsContent>
      </Tabs>
    </>
  );
}

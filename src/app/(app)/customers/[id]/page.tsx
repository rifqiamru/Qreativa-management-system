import type { Metadata } from "next";
import Link from "next/link";
import { Archive, ArchiveRestore, FileText, MessageCircle, Plus, ShoppingCart } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { DetailList, EmptyState, PageHeader } from "@/components/ui/states";
import { Stat } from "@/components/ui/stat";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ConfirmActionButton } from "@/components/forms/confirm-action-button";
import { LeadStageBadge, OrderStatusBadge, PaymentStatusBadge, QuotationStatusBadge } from "@/components/shared/status-badges";
import { can } from "@/lib/permissions";
import { requirePage } from "@/lib/auth/session";
import { formatDate } from "@/lib/utils/dates";
import { formatRupiah } from "@/lib/utils/money";
import { addCustomerActivityAction, deleteCustomerActivityAction, setCustomerArchivedAction } from "@/features/crm/actions";
import { CUSTOMER_TYPES, labelOf, whatsappLink } from "@/features/crm/constants";
import { ActivityForm, Timeline } from "@/features/crm/components/activity-timeline";
import { AddressesPanel } from "@/features/crm/components/addresses-panel";
import { ContactsPanel } from "@/features/crm/components/contacts-panel";
import { CustomerFormButton } from "@/features/crm/components/customer-form";
import { getCustomerDetail } from "@/features/crm/queries.server";
import { PAYMENT_METHODS } from "@/features/sales/constants";
import { getAssignableUsers } from "@/features/shared/users.server";

export const metadata: Metadata = { title: "Detail pelanggan" };

export default async function CustomerDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await requirePage("customers.view");
  const { id } = await params;
  const d = await getCustomerDetail(id, session);
  const c = d.customer;
  const canManage = can(session, "customers.manage");
  const users = canManage ? await getAssignableUsers() : [];
  const wa = whatsappLink(c.whatsapp);
  const archived = c.deleted_at !== null;

  return (
    <>
      <PageHeader
        eyebrow={
          <Link href="/customers" className="hover:underline">
            Customers
          </Link>
        }
        title={
          <span className="flex flex-wrap items-center gap-2">
            {c.name} <Badge variant="secondary">{labelOf(CUSTOMER_TYPES, c.customer_type)}</Badge>
            {archived ? <Badge variant="destructive">Diarsipkan</Badge> : null}
          </span>
        }
        description={c.number}
        actions={
          <>
            {wa ? (
              <Button asChild variant="outline">
                <a href={wa} target="_blank" rel="noreferrer">
                  <MessageCircle /> WhatsApp
                </a>
              </Button>
            ) : null}
            {can(session, "quotations.manage") && !archived ? (
              <Button asChild variant="outline">
                <Link href={`/quotations/new?customer=${c.id}`}>
                  <FileText /> Quotation
                </Link>
              </Button>
            ) : null}
            {can(session, "orders.manage") && !archived ? (
              <Button asChild variant="outline">
                <Link href={`/orders/new?customer=${c.id}`}>
                  <ShoppingCart /> Pesanan
                </Link>
              </Button>
            ) : null}
            {canManage ? (
              <>
                <CustomerFormButton
                  users={users}
                  initial={{
                    id: c.id, name: c.name, customerType: c.customer_type, companyName: c.company_name ?? "", phone: c.phone ?? "", whatsapp: c.whatsapp ?? "",
                    email: c.email ?? "", address: c.address ?? "", city: c.city ?? "", province: c.province ?? "", postalCode: c.postal_code ?? "",
                    taxId: c.tax_id ?? "", notes: c.notes ?? "", accountManagerId: c.account_manager_id ?? "",
                  }}
                />
                <ConfirmActionButton
                  variant="outline"
                  title={archived ? "Aktifkan kembali pelanggan?" : "Arsipkan pelanggan?"}
                  description={archived ? undefined : "Pelanggan yang diarsipkan tidak muncul di pencarian. Riwayat transaksinya tetap tersimpan."}
                  confirmLabel={archived ? "Aktifkan" : "Arsipkan"}
                  action={() => setCustomerArchivedAction(c.id, !archived)}
                >
                  {archived ? <ArchiveRestore /> : <Archive />} {archived ? "Aktifkan" : "Arsipkan"}
                </ConfirmActionButton>
              </>
            ) : null}
          </>
        }
      />

      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Jumlah pesanan" value={d.stats?.order_count ?? 0} />
        <Stat label="Total transaksi" value={formatRupiah(d.stats?.total_order_value ?? 0)} tone="brand" />
        <Stat label="Total pembayaran" value={formatRupiah(d.stats?.total_paid ?? 0)} tone="teal" />
        <Stat label="Piutang" value={formatRupiah(d.stats?.outstanding ?? 0)} tone={(d.stats?.outstanding ?? 0) > 0 ? "warning" : "default"} hint={d.stats?.last_order_date ? `Pesanan terakhir ${formatDate(d.stats.last_order_date)}` : undefined} />
      </div>

      <Tabs defaultValue="overview">
        <div className="overflow-x-auto">
          <TabsList>
            <TabsTrigger value="overview">Ringkasan</TabsTrigger>
            <TabsTrigger value="contacts">Kontak ({d.contacts.length})</TabsTrigger>
            <TabsTrigger value="addresses">Alamat ({d.addresses.length})</TabsTrigger>
            <TabsTrigger value="comms">Komunikasi ({d.activities.length})</TabsTrigger>
            {d.orders ? <TabsTrigger value="orders">Pesanan ({d.orders.length})</TabsTrigger> : null}
            {d.quotations ? <TabsTrigger value="quotations">Quotation ({d.quotations.length})</TabsTrigger> : null}
            {d.payments ? <TabsTrigger value="payments">Pembayaran ({d.payments.length})</TabsTrigger> : null}
          </TabsList>
        </div>

        <TabsContent value="overview">
          <div className="grid gap-4 lg:grid-cols-3">
            <Card className="lg:col-span-2">
              <CardHeader>
                <CardTitle>Informasi pelanggan</CardTitle>
              </CardHeader>
              <CardContent>
                <DetailList
                  items={[
                    { label: "Nama resmi / perusahaan", value: c.company_name },
                    { label: "WhatsApp", value: c.whatsapp },
                    { label: "Telepon", value: c.phone },
                    { label: "Email", value: c.email },
                    { label: "Alamat", value: [c.address, c.city, c.province, c.postal_code].filter(Boolean).join(", ") || null },
                    { label: "NPWP", value: c.tax_id },
                    { label: "Account manager", value: c.manager?.full_name },
                    { label: "Dibuat", value: `${formatDate(c.created_at)}${c.creator?.full_name ? ` oleh ${c.creator.full_name}` : ""}` },
                  ]}
                />
                {c.notes ? <p className="mt-4 whitespace-pre-wrap rounded-lg bg-muted p-3 text-sm">{c.notes}</p> : null}
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle>Prospek terkait</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {d.leads && d.leads.length > 0 ? (
                  d.leads.map((l) => (
                    <Link key={l.id} href={`/leads/${l.id}`} className="flex items-center justify-between rounded-md border p-2 text-sm hover:bg-muted">
                      <span>
                        {l.name}
                        <span className="block text-xs text-muted-foreground">{l.number}</span>
                      </span>
                      <LeadStageBadge stage={l.stage} />
                    </Link>
                  ))
                ) : (
                  <p className="text-sm text-muted-foreground">Tidak ada prospek terkait.</p>
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="contacts">
          <ContactsPanel customerId={c.id} contacts={d.contacts} canManage={canManage} />
        </TabsContent>
        <TabsContent value="addresses">
          <AddressesPanel customerId={c.id} addresses={d.addresses} canManage={canManage} />
        </TabsContent>
        <TabsContent value="comms">
          <div className="grid gap-4 lg:grid-cols-[1fr_22rem]">
            <Card>
              <CardContent className="pt-5 sm:pt-5">
                <Timeline
                  entries={d.activities.map((a) => ({
                    id: a.id, type: a.activity_type, summary: a.summary, occurredAt: a.occurred_at, author: a.author?.full_name ?? null,
                    deletable: canManage && a.created_by === session.userId,
                  }))}
                  entityId={c.id}
                  onDelete={canManage ? deleteCustomerActivityAction : undefined}
                />
              </CardContent>
            </Card>
            {canManage ? <ActivityForm kind="customer" entityId={c.id} action={addCustomerActivityAction} /> : null}
          </div>
        </TabsContent>

        {d.orders ? (
          <TabsContent value="orders">
            <RelatedTable
              empty="Belum ada pesanan"
              action={can(session, "orders.manage") && !archived ? { href: `/orders/new?customer=${c.id}`, label: "Pesanan baru" } : undefined}
              head={["Nomor", "Judul", "Tanggal", "Status", "Total", "Sisa tagihan"]}
              rows={d.orders.map((o) => ({
                key: o.id,
                href: `/orders/${o.id}`,
                cells: [o.number, o.title, formatDate(o.order_date), <OrderStatusBadge key="s" status={o.status} />, formatRupiah(o.grand_total), formatRupiah(o.balance_due)],
              }))}
            />
          </TabsContent>
        ) : null}
        {d.quotations ? (
          <TabsContent value="quotations">
            <RelatedTable
              empty="Belum ada quotation"
              action={can(session, "quotations.manage") && !archived ? { href: `/quotations/new?customer=${c.id}`, label: "Quotation baru" } : undefined}
              head={["Nomor", "Judul", "Tanggal", "Berlaku s/d", "Status", "Total"]}
              rows={d.quotations.map((q) => ({
                key: q.id,
                href: `/quotations/${q.id}`,
                cells: [q.number, q.title, formatDate(q.quotation_date), formatDate(q.valid_until), <QuotationStatusBadge key="s" status={q.status} />, formatRupiah(q.grand_total)],
              }))}
            />
          </TabsContent>
        ) : null}
        {d.payments ? (
          <TabsContent value="payments">
            <RelatedTable
              empty="Belum ada pembayaran"
              head={["Nomor", "Pesanan", "Tanggal", "Metode", "Status", "Nominal"]}
              rows={d.payments.map((p) => ({
                key: p.id,
                href: `/payments?q=${encodeURIComponent(p.number)}`,
                cells: [p.number, p.orders?.number ?? "—", formatDate(p.payment_date), labelOf(PAYMENT_METHODS, p.method), <PaymentStatusBadge key="s" status={p.status} />, formatRupiah(p.amount)],
              }))}
            />
          </TabsContent>
        ) : null}
      </Tabs>
    </>
  );
}

function RelatedTable({ head, rows, empty, action }: { head: string[]; rows: { key: string; href: string; cells: React.ReactNode[] }[]; empty: string; action?: { href: string; label: string } }) {
  return (
    <div className="space-y-3">
      {action ? (
        <div className="flex justify-end">
          <Button asChild size="sm">
            <Link href={action.href}>
              <Plus /> {action.label}
            </Link>
          </Button>
        </div>
      ) : null}
      {rows.length === 0 ? (
        <EmptyState title={empty} />
      ) : (
        <div className="overflow-hidden rounded-xl border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                {head.map((h, i) => (
                  <TableHead key={h} className={i >= head.length - 2 && h !== "Status" ? "text-right" : undefined}>
                    {h}
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((r) => (
                <TableRow key={r.key}>
                  {r.cells.map((cell, i) => (
                    <TableCell key={i} className={i >= head.length - 2 && head[i] !== "Status" ? "text-right tabular-nums" : undefined}>
                      {i === 0 ? (
                        <Link href={r.href} className="font-medium hover:text-primary hover:underline">
                          {cell}
                        </Link>
                      ) : (
                        cell
                      )}
                    </TableCell>
                  ))}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  );
}

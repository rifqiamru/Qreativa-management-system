import type { Metadata } from "next";
import Link from "next/link";
import { Copy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { DetailList, PageHeader } from "@/components/ui/states";
import { QuotationStatusBadge } from "@/components/shared/status-badges";
import { can } from "@/lib/permissions";
import { requirePage } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { formatDate, formatDateTime } from "@/lib/utils/dates";
import { ItemsTable, TotalsSummary } from "@/features/sales/components/document-view";
import { QuotationActions } from "@/features/sales/components/quotation-actions";
import { getQuotation } from "@/features/sales/queries.server";

export const metadata: Metadata = { title: "Detail quotation" };

export default async function QuotationDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await requirePage("quotations.view");
  const { id } = await params;
  const q = await getQuotation(id);
  const order = q.orders ?? null;
  const productIds = q.quotation_items.map((i) => i.product_id).filter((x): x is string => Boolean(x));
  let productionDays = 7;
  if (productIds.length) {
    const supabase = await createSupabaseServerClient();
    const { data } = await supabase.from("products").select("production_days").in("id", productIds);
    productionDays = Math.max(7, ...(data ?? []).map((p) => p.production_days ?? 0));
  }

  return (
    <>
      <PageHeader
        eyebrow={<Link href="/quotations" className="hover:underline">Quotations</Link>}
        title={
          <span className="flex flex-wrap items-center gap-2">
            {q.number} <QuotationStatusBadge status={q.status} expired={q.expired} />
          </span>
        }
        description={q.title}
        actions={
          <>
            <QuotationActions id={q.id} status={q.status} expired={q.expired} orderId={order?.id ?? null} productionDays={productionDays} />
            {can(session, "quotations.manage") ? (
              <Button asChild variant="ghost">
                <Link href={`/quotations/new?copy=${q.id}`}>
                  <Copy /> Duplikat
                </Link>
              </Button>
            ) : null}
          </>
        }
      />
      <div className="grid gap-4 xl:grid-cols-[1fr_22rem]">
        <Card className="overflow-hidden">
          <CardHeader>
            <CardTitle>Item penawaran</CardTitle>
          </CardHeader>
          <ItemsTable items={q.quotation_items} />
          <CardContent className="border-t pt-4 sm:pt-4">
            <TotalsSummary t={q} />
          </CardContent>
        </Card>
        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Detail</CardTitle>
            </CardHeader>
            <CardContent>
              <DetailList
                className="sm:grid-cols-1"
                items={[
                  { label: "Pelanggan", value: q.customers ? <Link className="text-primary hover:underline" href={`/customers/${q.customers.id}`}>{q.customers.name}</Link> : "—" },
                  { label: "Up.", value: q.contact_name },
                  { label: "Prospek", value: q.leads ? <Link className="text-primary hover:underline" href={`/leads/${q.leads.id}`}>{q.leads.name}</Link> : null },
                  { label: "Tanggal", value: formatDate(q.quotation_date) },
                  { label: "Berlaku sampai", value: <span className={q.expired ? "text-destructive" : undefined}>{formatDate(q.valid_until)}</span> },
                  { label: "Penanggung jawab", value: q.assignee?.full_name },
                  { label: "Dikirim", value: q.sent_at ? formatDateTime(q.sent_at) : null },
                  ...(q.decided_at
                    ? [{ label: q.status === "rejected" ? "Ditolak" : "Disetujui", value: `${formatDateTime(q.decided_at)}${q.decider?.full_name ? ` · dicatat ${q.decider.full_name}` : ""}` }]
                    : []),
                  ...(q.decision_note ? [{ label: "Catatan keputusan", value: q.decision_note }] : []),
                  ...(order ? [{ label: "Pesanan", value: <Link className="text-primary hover:underline" href={`/orders/${order.id}`}>{order.number}</Link> }] : []),
                ]}
              />
            </CardContent>
          </Card>
          {q.notes || q.terms ? (
            <Card>
              <CardHeader>
                <CardTitle>Catatan & ketentuan</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-sm">
                {q.notes ? <p className="whitespace-pre-wrap">{q.notes}</p> : null}
                {q.terms ? <p className="whitespace-pre-wrap text-muted-foreground">{q.terms}</p> : null}
              </CardContent>
            </Card>
          ) : null}
        </div>
      </div>
    </>
  );
}

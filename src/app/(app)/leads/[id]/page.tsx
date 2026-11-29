import type { Metadata } from "next";
import Link from "next/link";
import { Archive, ArchiveRestore, FileText, MessageCircle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { DetailList, PageHeader } from "@/components/ui/states";
import { ConfirmActionButton } from "@/components/forms/confirm-action-button";
import { LeadStageBadge, QuotationStatusBadge } from "@/components/shared/status-badges";
import { can } from "@/lib/permissions";
import { requirePage } from "@/lib/auth/session";
import { formatDate, formatDateTime, toDateTimeLocal } from "@/lib/utils/dates";
import { formatQty, formatRupiah } from "@/lib/utils/money";
import { addLeadActivityAction, setLeadArchivedAction } from "@/features/crm/actions";
import { CUSTOMER_TYPES, LEAD_SOURCES, labelOf, whatsappLink } from "@/features/crm/constants";
import { ActivityForm, Timeline } from "@/features/crm/components/activity-timeline";
import { ConvertLeadButton, LeadStageButton } from "@/features/crm/components/lead-actions";
import { LeadFormButton } from "@/features/crm/components/lead-form";
import { getLeadDetail } from "@/features/crm/queries.server";
import { getAssignableUsers } from "@/features/shared/users.server";

export const metadata: Metadata = { title: "Detail prospek" };

export default async function LeadDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await requirePage("leads.view");
  const { id } = await params;
  const { lead: l, activities, quotations } = await getLeadDetail(id);
  const canManage = can(session, "leads.manage");
  const users = canManage ? await getAssignableUsers() : [];
  const wa = whatsappLink(l.whatsapp);
  const archived = l.deleted_at !== null;
  const closed = l.stage === "won" || l.stage === "lost";

  return (
    <>
      <PageHeader
        eyebrow={
          <Link href="/leads" className="hover:underline">
            Leads
          </Link>
        }
        title={
          <span className="flex flex-wrap items-center gap-2">
            {l.name} <LeadStageBadge stage={l.stage} />
            {archived ? <Badge variant="destructive">Diarsipkan</Badge> : null}
          </span>
        }
        description={`${l.number}${l.company_name ? ` · ${l.company_name}` : ""}`}
        actions={
          <>
            {wa ? (
              <Button asChild variant="outline">
                <a href={wa} target="_blank" rel="noreferrer">
                  <MessageCircle /> WhatsApp
                </a>
              </Button>
            ) : null}
            {canManage && !archived ? <LeadStageButton leadId={l.id} stage={l.stage} /> : null}
            {canManage && !archived && !l.customer_id && can(session, "customers.manage") ? <ConvertLeadButton leadId={l.id} /> : null}
            {l.customer_id && can(session, "quotations.manage") && !archived && l.stage !== "lost" ? (
              <Button asChild>
                <Link href={`/quotations/new?customer=${l.customer_id}&lead=${l.id}`}>
                  <FileText /> Buat quotation
                </Link>
              </Button>
            ) : null}
            {canManage ? (
              <>
                <LeadFormButton
                  users={users}
                  currentUserId={session.userId}
                  initial={{
                    id: l.id, name: l.name, companyName: l.company_name ?? "", customerType: l.customer_type, phone: l.phone ?? "", whatsapp: l.whatsapp ?? "",
                    email: l.email ?? "", source: l.source, needs: l.needs ?? "", estimatedBudget: l.estimated_budget, estimatedQuantity: l.estimated_quantity,
                    targetDate: l.target_date ?? "", assignedTo: l.assigned_to ?? "", nextFollowUpAt: toDateTimeLocal(l.next_follow_up_at), notes: l.notes ?? "",
                  }}
                />
                <ConfirmActionButton
                  variant="outline"
                  title={archived ? "Pulihkan prospek?" : "Arsipkan prospek?"}
                  confirmLabel={archived ? "Pulihkan" : "Arsipkan"}
                  action={() => setLeadArchivedAction(l.id, !archived)}
                >
                  {archived ? <ArchiveRestore /> : <Archive />}
                  <span className="sr-only sm:not-sr-only">{archived ? "Pulihkan" : "Arsipkan"}</span>
                </ConfirmActionButton>
              </>
            ) : null}
          </>
        }
      />

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-1">
          <Card>
            <CardHeader>
              <CardTitle>Informasi prospek</CardTitle>
            </CardHeader>
            <CardContent>
              <DetailList
                className="sm:grid-cols-1"
                items={[
                  { label: "Jenis", value: labelOf(CUSTOMER_TYPES, l.customer_type) },
                  { label: "Sumber", value: labelOf(LEAD_SOURCES, l.source) },
                  { label: "WhatsApp / Telepon", value: [l.whatsapp, l.phone].filter(Boolean).join(" · ") || null },
                  { label: "Email", value: l.email },
                  { label: "Estimasi anggaran", value: l.estimated_budget ? formatRupiah(l.estimated_budget) : null },
                  { label: "Estimasi kuantitas", value: l.estimated_quantity ? formatQty(l.estimated_quantity) : null },
                  { label: "Target pemesanan", value: formatDate(l.target_date) },
                  { label: "Follow-up berikutnya", value: closed ? "—" : formatDateTime(l.next_follow_up_at) },
                  { label: "Penanggung jawab", value: l.assignee?.full_name },
                  { label: "Pelanggan", value: l.customer ? <Link className="text-primary hover:underline" href={`/customers/${l.customer.id}`}>{l.customer.name}</Link> : "Belum dikonversi" },
                  ...(l.stage === "lost" ? [{ label: "Alasan kalah", value: l.lost_reason }] : []),
                ]}
              />
              {l.needs ? (
                <div className="mt-4">
                  <p className="text-xs text-muted-foreground">Kebutuhan</p>
                  <p className="mt-1 whitespace-pre-wrap rounded-lg bg-muted p-3 text-sm">{l.needs}</p>
                </div>
              ) : null}
              {l.notes ? <p className="mt-3 whitespace-pre-wrap text-sm text-muted-foreground">{l.notes}</p> : null}
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Quotation</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {quotations.length === 0 ? (
                <p className="text-sm text-muted-foreground">{l.customer_id ? "Belum ada quotation." : "Konversi prospek menjadi pelanggan untuk membuat quotation."}</p>
              ) : (
                quotations.map((q) => (
                  <Link key={q.id} href={`/quotations/${q.id}`} className="flex items-center justify-between gap-2 rounded-md border p-2 text-sm hover:bg-muted">
                    <span className="min-w-0">
                      <span className="block truncate">{q.title}</span>
                      <span className="block text-xs text-muted-foreground">
                        {q.number} · {formatRupiah(q.grand_total)}
                      </span>
                    </span>
                    <QuotationStatusBadge status={q.status} />
                  </Link>
                ))
              )}
            </CardContent>
          </Card>
        </div>
        <div className="space-y-4 lg:col-span-2">
          {canManage && !archived ? <ActivityForm kind="lead" entityId={l.id} action={addLeadActivityAction} /> : null}
          <Card>
            <CardHeader>
              <CardTitle>Riwayat follow-up</CardTitle>
            </CardHeader>
            <CardContent>
              <Timeline
                entityId={l.id}
                entries={activities.map((a) => ({
                  id: a.id, type: a.activity_type, summary: a.summary, occurredAt: a.occurred_at, author: a.author?.full_name ?? null,
                  nextFollowUpAt: a.next_follow_up_at, deletable: false,
                }))}
              />
            </CardContent>
          </Card>
        </div>
      </div>
    </>
  );
}

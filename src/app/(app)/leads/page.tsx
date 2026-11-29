import type { Metadata } from "next";
import { PageHeader } from "@/components/ui/states";
import { can } from "@/lib/permissions";
import { requirePage } from "@/lib/auth/session";
import type { SearchParams } from "@/lib/list-params";
import { LeadFormButton } from "@/features/crm/components/lead-form";
import { LeadsTable } from "@/features/crm/components/leads-table";
import { listLeads } from "@/features/crm/queries.server";
import { getAssignableUsers } from "@/features/shared/users.server";

export const metadata: Metadata = { title: "Leads" };

export default async function LeadsPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const session = await requirePage("leads.view");
  const sp = await searchParams;
  const canManage = can(session, "leads.manage");
  const [data, users] = await Promise.all([listLeads(sp, session), canManage ? getAssignableUsers() : Promise.resolve([])]);
  return (
    <>
      <PageHeader
        title="Leads"
        description="Prospek pelanggan dan jadwal follow-up."
        actions={canManage ? <LeadFormButton users={users} currentUserId={session.userId} /> : null}
      />
      <LeadsTable rows={data.rows} total={data.total} query={data.query} stageCounts={data.stageCounts} />
    </>
  );
}

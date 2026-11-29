import type { Metadata } from "next";
import { PageHeader } from "@/components/ui/states";
import { requirePage } from "@/lib/auth/session";
import type { SearchParams } from "@/lib/list-params";
import { ActivityTable } from "@/features/activity/activity-table";
import { listActivity } from "@/features/activity/queries.server";
import { getAssignableUsers } from "@/features/shared/users.server";

export const metadata: Metadata = { title: "Activity Log" };

export default async function ActivityPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  await requirePage("activity.view");
  const [{ rows, total, query }, users] = await Promise.all([listActivity(await searchParams), getAssignableUsers()]);
  return (
    <>
      <PageHeader title="Activity Log" description="Jejak audit seluruh perubahan data penting. Log tidak dapat diubah atau dihapus." />
      <ActivityTable rows={rows} total={total} query={query} users={users} />
    </>
  );
}

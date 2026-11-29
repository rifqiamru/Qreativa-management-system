import type { Metadata } from "next";
import Link from "next/link";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/states";
import { can } from "@/lib/permissions";
import { requirePage } from "@/lib/auth/session";
import type { SearchParams } from "@/lib/list-params";
import { QuotationsTable } from "@/features/sales/components/quotations-table";
import { listQuotations } from "@/features/sales/queries.server";

export const metadata: Metadata = { title: "Quotations" };

export default async function QuotationsPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const session = await requirePage("quotations.view");
  const { rows, total, query } = await listQuotations(await searchParams);
  return (
    <>
      <PageHeader
        title="Quotations"
        description="Penawaran harga, persetujuan pelanggan, dan konversi ke pesanan."
        actions={
          can(session, "quotations.manage") ? (
            <Button asChild>
              <Link href="/quotations/new">
                <Plus /> Quotation baru
              </Link>
            </Button>
          ) : null
        }
      />
      <QuotationsTable rows={rows} total={total} query={query} />
    </>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/states";
import { can } from "@/lib/permissions";
import { requirePage } from "@/lib/auth/session";
import type { SearchParams } from "@/lib/list-params";
import { OrdersTable } from "@/features/sales/components/orders-table";
import { listOrders } from "@/features/sales/queries.server";

export const metadata: Metadata = { title: "Orders" };

export default async function OrdersPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const session = await requirePage("orders.view");
  const { rows, total, query } = await listOrders(await searchParams);
  return (
    <>
      <PageHeader
        title="Orders"
        description="Pesanan pelanggan dari DP hingga selesai."
        actions={
          can(session, "orders.manage") ? (
            <Button asChild>
              <Link href="/orders/new">
                <Plus /> Pesanan baru
              </Link>
            </Button>
          ) : null
        }
      />
      <OrdersTable rows={rows} total={total} query={query} showMoney={can(session, "payments.view")} />
    </>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/ui/states";
import { requirePage } from "@/lib/auth/session";
import { uuidParam, type SearchParams } from "@/lib/list-params";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { addDays, todayInTz } from "@/lib/utils/dates";
import { bpToPercent } from "@/lib/utils/money";
import { emptyItem } from "@/features/sales/components/items-editor";
import { OrderForm } from "@/features/sales/components/order-form";
import { getSalesDefaults } from "@/features/sales/queries.server";
import { getAssignableUsers } from "@/features/shared/users.server";

export const metadata: Metadata = { title: "Pesanan baru" };

export default async function NewOrderPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const session = await requirePage("orders.manage");
  const sp = await searchParams;
  const customerId = uuidParam(sp, "customer");
  const supabase = await createSupabaseServerClient();
  const [users, defaults, customer] = await Promise.all([
    getAssignableUsers(),
    getSalesDefaults(),
    customerId ? supabase.from("customers").select("id, name, address, city").eq("id", customerId).maybeSingle() : Promise.resolve({ data: null }),
  ]);
  const today = todayInTz();
  const c = customer.data;
  return (
    <>
      <PageHeader
        eyebrow={<Link href="/orders" className="hover:underline">Orders</Link>}
        title="Pesanan baru"
        description="Untuk pesanan tanpa quotation (mis. repeat order). Pesanan dimulai sebagai draft; nomor dibuat otomatis."
      />
      <OrderForm
        users={users}
        initialCustomer={c ? { id: c.id, label: c.name } : null}
        initial={{
          id: "", customerId: c?.id ?? "", title: "", orderDate: today, deadline: addDays(today, 14), discountAmount: 0, additionalCost: 0, additionalCostLabel: "",
          shippingCost: 0, taxRatePercent: bpToPercent(defaults.taxRateBp), shippingAddress: [c?.address, c?.city].filter(Boolean).join(", "), customerNotes: "",
          internalNotes: "", assignedTo: session.userId, items: [emptyItem()],
        }}
      />
    </>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { PageHeader } from "@/components/ui/states";
import { requirePage } from "@/lib/auth/session";
import { bpToPercent } from "@/lib/utils/money";
import { ORDER_EDITABLE_STATUSES } from "@/features/sales/constants";
import { OrderForm } from "@/features/sales/components/order-form";
import { itemRowToForm } from "@/features/sales/mappers";
import { getOrder } from "@/features/sales/queries.server";
import { getAssignableUsers } from "@/features/shared/users.server";

export const metadata: Metadata = { title: "Edit pesanan" };

export default async function EditOrderPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await requirePage("orders.manage");
  const { id } = await params;
  const [{ order: o, payments }, users] = await Promise.all([getOrder(id, session), getAssignableUsers()]);
  if (o.status === "completed" || o.status === "cancelled") redirect(`/orders/${id}`);
  const locked = !ORDER_EDITABLE_STATUSES.includes(o.status);
  return (
    <>
      <PageHeader eyebrow={<Link href={`/orders/${id}`} className="hover:underline">{o.number}</Link>} title="Edit pesanan" />
      <OrderForm
        users={users}
        financialLocked={locked}
        customerLocked={o.paid_amount > 0 || (payments?.length ?? 0) > 0 || o.quotation_id !== null}
        initialCustomer={o.customers ? { id: o.customers.id, label: o.customers.name } : null}
        initial={{
          id: o.id, customerId: o.customer_id, title: o.title, orderDate: o.order_date, deadline: o.deadline ?? "", discountAmount: o.discount_amount,
          additionalCost: o.additional_cost, additionalCostLabel: o.additional_cost_label ?? "", shippingCost: o.shipping_cost, taxRatePercent: bpToPercent(o.tax_rate_bp),
          shippingAddress: o.shipping_address ?? "", customerNotes: o.customer_notes ?? "", internalNotes: o.internal_notes ?? "", assignedTo: o.assigned_to ?? "",
          items: o.order_items.map((i) => itemRowToForm(i)),
        }}
      />
    </>
  );
}

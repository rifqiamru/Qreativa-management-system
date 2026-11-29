import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { PageHeader } from "@/components/ui/states";
import { requirePage } from "@/lib/auth/session";
import { bpToPercent } from "@/lib/utils/money";
import { QuotationForm } from "@/features/sales/components/quotation-form";
import { itemRowToForm } from "@/features/sales/mappers";
import { getQuotation } from "@/features/sales/queries.server";
import { getAssignableUsers } from "@/features/shared/users.server";

export const metadata: Metadata = { title: "Edit quotation" };

export default async function EditQuotationPage({ params }: { params: Promise<{ id: string }> }) {
  await requirePage("quotations.manage");
  const { id } = await params;
  const [q, users] = await Promise.all([getQuotation(id), getAssignableUsers()]);
  if (q.status !== "draft" && q.status !== "sent") redirect(`/quotations/${id}`);
  return (
    <>
      <PageHeader eyebrow={<Link href={`/quotations/${id}`} className="hover:underline">{q.number}</Link>} title="Edit quotation" />
      <QuotationForm
        users={users}
        initialCustomer={q.customers ? { id: q.customers.id, label: q.customers.name } : null}
        leadLabel={q.leads ? `${q.leads.name} (${q.leads.number})` : null}
        initial={{
          id: q.id, customerId: q.customer_id, leadId: q.lead_id ?? "", contactName: q.contact_name ?? "", title: q.title, quotationDate: q.quotation_date,
          validUntil: q.valid_until, discountAmount: q.discount_amount, additionalCost: q.additional_cost, additionalCostLabel: q.additional_cost_label ?? "",
          shippingCost: q.shipping_cost, taxRatePercent: bpToPercent(q.tax_rate_bp), notes: q.notes ?? "", terms: q.terms ?? "", assignedTo: q.assigned_to ?? "",
          items: q.quotation_items.map((i) => itemRowToForm(i)),
        }}
      />
    </>
  );
}

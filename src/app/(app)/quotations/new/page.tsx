import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/ui/states";
import { requirePage } from "@/lib/auth/session";
import { firstParam, uuidParam, type SearchParams } from "@/lib/list-params";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { addDays, todayInTz } from "@/lib/utils/dates";
import { bpToPercent } from "@/lib/utils/money";
import { emptyItem } from "@/features/sales/components/items-editor";
import { QuotationForm } from "@/features/sales/components/quotation-form";
import { itemRowToForm } from "@/features/sales/mappers";
import { getSalesDefaults } from "@/features/sales/queries.server";
import { getAssignableUsers } from "@/features/shared/users.server";

export const metadata: Metadata = { title: "Quotation baru" };

export default async function NewQuotationPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const session = await requirePage("quotations.manage");
  const sp = await searchParams;
  const supabase = await createSupabaseServerClient();
  const customerId = uuidParam(sp, "customer");
  const leadId = uuidParam(sp, "lead");
  const copyFrom = uuidParam(sp, "copy");
  const [users, defaults, customer, lead, source] = await Promise.all([
    getAssignableUsers(),
    getSalesDefaults(),
    customerId ? supabase.from("customers").select("id, name").eq("id", customerId).maybeSingle() : Promise.resolve({ data: null }),
    leadId ? supabase.from("leads").select("id, name, number, needs").eq("id", leadId).maybeSingle() : Promise.resolve({ data: null }),
    copyFrom ? supabase.from("quotations").select("*, quotation_items(*), customers(id, name)").eq("id", copyFrom).maybeSingle() : Promise.resolve({ data: null }),
  ]);
  const today = todayInTz();
  const src = source.data;
  const initialCustomer = src?.customers ? { id: src.customers.id, label: src.customers.name } : customer.data ? { id: customer.data.id, label: customer.data.name } : null;

  return (
    <>
      <PageHeader
        eyebrow={<Link href="/quotations" className="hover:underline">Quotations</Link>}
        title={src ? `Duplikat ${src.number}` : "Quotation baru"}
        description="Nomor quotation dibuat otomatis saat disimpan."
      />
      <QuotationForm
        users={users}
        initialCustomer={initialCustomer}
        leadLabel={lead.data ? `${lead.data.name} (${lead.data.number})` : null}
        initial={{
          id: "",
          customerId: initialCustomer?.id ?? "",
          leadId: lead.data?.id ?? "",
          contactName: src?.contact_name ?? (lead.data?.name ?? ""),
          title: src?.title ?? firstParam(sp.title) ?? "",
          quotationDate: today,
          validUntil: addDays(today, defaults.validityDays),
          discountAmount: src?.discount_amount ?? 0,
          additionalCost: src?.additional_cost ?? 0,
          additionalCostLabel: src?.additional_cost_label ?? "",
          shippingCost: src?.shipping_cost ?? 0,
          taxRatePercent: bpToPercent(src?.tax_rate_bp ?? defaults.taxRateBp),
          notes: src?.notes ?? "",
          terms: src?.terms ?? defaults.terms,
          assignedTo: session.userId,
          items: src ? [...src.quotation_items].sort((a, b) => a.sort_order - b.sort_order).map((i) => itemRowToForm(i, false)) : [{ ...emptyItem(), specification: lead.data?.needs ?? "" }],
        }}
      />
    </>
  );
}

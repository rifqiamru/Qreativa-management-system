import type { Metadata } from "next";
import { PageHeader } from "@/components/ui/states";
import { can } from "@/lib/permissions";
import { requirePage } from "@/lib/auth/session";
import { bpToPercent } from "@/lib/utils/money";
import { SalesDefaultsForm } from "@/features/settings/components/settings-forms";
import { getSalesDefaults } from "@/features/sales/queries.server";

export const metadata: Metadata = { title: "System Settings" };

export default async function SystemSettingsPage() {
  const session = await requirePage("settings.manage");
  const d = await getSalesDefaults();
  return (
    <>
      <PageHeader title="System Settings" description="Pengaturan bawaan operasional." />
      <SalesDefaultsForm
        canEdit={can(session, "settings.manage")}
        initial={{ quotationValidityDays: d.validityDays, defaultTaxPercent: bpToPercent(d.taxRateBp), quotationTerms: d.terms, minDownPaymentPercent: d.minDownPaymentPercent }}
      />
    </>
  );
}

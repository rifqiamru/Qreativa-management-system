import type { Metadata } from "next";
import { PageHeader } from "@/components/ui/states";
import { can } from "@/lib/permissions";
import { requirePage } from "@/lib/auth/session";
import { CompanyProfileForm } from "@/features/settings/components/settings-forms";
import { getCompanyProfile } from "@/features/settings/company.server";

export const metadata: Metadata = { title: "Company Profile" };

export default async function CompanyPage() {
  const session = await requirePage("settings.manage");
  return (
    <>
      <PageHeader title="Company Profile" description="Identitas Qreativa untuk dokumen penawaran dan tagihan." />
      <CompanyProfileForm initial={await getCompanyProfile()} canEdit={can(session, "settings.manage")} />
    </>
  );
}

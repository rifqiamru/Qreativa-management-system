import type { Metadata } from "next";
import { PageHeader } from "@/components/ui/states";
import { can } from "@/lib/permissions";
import { requirePage } from "@/lib/auth/session";
import type { SearchParams } from "@/lib/list-params";
import { CustomerFormButton } from "@/features/crm/components/customer-form";
import { CustomersTable } from "@/features/crm/components/customers-table";
import { listCustomers } from "@/features/crm/queries.server";
import { getAssignableUsers } from "@/features/shared/users.server";

export const metadata: Metadata = { title: "Customers" };

export default async function CustomersPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const session = await requirePage("customers.view");
  const sp = await searchParams;
  const [{ rows, total, query }, users] = await Promise.all([listCustomers(sp), can(session, "customers.manage") ? getAssignableUsers() : Promise.resolve([])]);
  return (
    <>
      <PageHeader
        title="Customers"
        description="Data pelanggan, kontak, alamat, dan riwayat transaksi."
        actions={can(session, "customers.manage") ? <CustomerFormButton users={users} /> : null}
      />
      <CustomersTable rows={rows} total={total} query={query} />
    </>
  );
}

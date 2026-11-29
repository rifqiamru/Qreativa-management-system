import type { Metadata } from "next";
import { Clock, RotateCcw, Wallet } from "lucide-react";
import { PageHeader } from "@/components/ui/states";
import { Stat } from "@/components/ui/stat";
import { requirePage } from "@/lib/auth/session";
import type { SearchParams } from "@/lib/list-params";
import { formatRupiah } from "@/lib/utils/money";
import { PaymentsTable } from "@/features/payments/components/payments-table";
import { listPayments } from "@/features/sales/queries.server";

export const metadata: Metadata = { title: "Payments" };

export default async function PaymentsPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  await requirePage("payments.view");
  const { rows, total, query, summary } = await listPayments(await searchParams);
  return (
    <>
      <PageHeader title="Payments" description="Pembayaran pelanggan. Hanya pembayaran terverifikasi yang dihitung sebagai uang diterima." />
      <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Stat label="Diterima (terverifikasi)" value={formatRupiah(summary.verified)} icon={Wallet} tone="teal" hint="Sesuai filter tanggal/metode" />
        <Stat label="Menunggu verifikasi" value={formatRupiah(summary.pending)} icon={Clock} tone="warning" hint={`${summary.pendingCount} pembayaran`} />
        <Stat label="Refund" value={formatRupiah(summary.refunded)} icon={RotateCcw} />
      </div>
      <PaymentsTable rows={rows} total={total} query={query} />
    </>
  );
}

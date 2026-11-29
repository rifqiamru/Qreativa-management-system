import type { Metadata } from "next";
import Link from "next/link";
import { LogoMark } from "@/components/layout/logo";
import { requirePage } from "@/lib/auth/session";
import { formatDateLong } from "@/lib/utils/dates";
import { bpToPercent, formatQty, formatRupiah } from "@/lib/utils/money";
import { PrintButton } from "@/features/sales/components/print-button";
import { getQuotation } from "@/features/sales/queries.server";
import { getCompanyProfile } from "@/features/settings/company.server";

export const metadata: Metadata = { title: "Cetak quotation" };

/** Printable A4 quotation. "Simpan sebagai PDF" from the browser print dialog exports a PDF. */
export default async function QuotationPrintPage({ params }: { params: Promise<{ id: string }> }) {
  await requirePage("quotations.view");
  const { id } = await params;
  const [q, company] = await Promise.all([getQuotation(id), getCompanyProfile()]);
  const c = q.customers;

  return (
    <div className="min-h-dvh bg-muted/40 px-3 py-6 print:bg-white print:p-0">
      <div className="no-print mx-auto mb-4 flex max-w-[210mm] items-center justify-between gap-2">
        <Link href={`/quotations/${q.id}`} className="text-sm text-primary hover:underline">
          ← Kembali ke {q.number}
        </Link>
        <PrintButton />
      </div>
      <article className="print-sheet mx-auto max-w-[210mm] rounded-lg border bg-white p-10 text-[13px] leading-relaxed text-[#2a1709] shadow-sm">
        <header className="flex items-start justify-between gap-6 border-b-2 border-[#E4572E] pb-5">
          <div className="flex items-center gap-3">
            <LogoMark className="size-12" />
            <div>
              <p className="text-xl font-bold text-[#3B1F0F]">{company.name}</p>
              {company.tagline ? <p className="text-xs text-[#7a5e4e]">{company.tagline}</p> : null}
              <p className="mt-1 text-xs text-[#7a5e4e]">
                {[company.address, company.city].filter(Boolean).join(", ")}
                {company.whatsapp || company.phone ? <><br />{[company.whatsapp && `WA ${company.whatsapp}`, company.phone].filter(Boolean).join(" · ")}</> : null}
                {company.email || company.website ? <><br />{[company.email, company.website].filter(Boolean).join(" · ")}</> : null}
              </p>
            </div>
          </div>
          <div className="text-right">
            <p className="text-2xl font-bold tracking-wide text-[#E4572E]">QUOTATION</p>
            <p className="font-semibold">{q.number}</p>
            <p className="text-xs text-[#7a5e4e]">Tanggal: {formatDateLong(q.quotation_date)}</p>
            <p className="text-xs text-[#7a5e4e]">Berlaku s/d: {formatDateLong(q.valid_until)}</p>
          </div>
        </header>

        <section className="mt-5 grid grid-cols-2 gap-6">
          <div>
            <p className="text-xs font-semibold uppercase text-[#2E8077]">Kepada</p>
            <p className="font-semibold">{c?.name}</p>
            {c?.company_name && c.company_name !== c.name ? <p>{c.company_name}</p> : null}
            {q.contact_name ? <p>Up. {q.contact_name}</p> : null}
            <p className="text-xs text-[#7a5e4e]">{[c?.address, c?.city, c?.province].filter(Boolean).join(", ")}</p>
            <p className="text-xs text-[#7a5e4e]">{[c?.whatsapp, c?.email].filter(Boolean).join(" · ")}</p>
          </div>
          <div>
            <p className="text-xs font-semibold uppercase text-[#2E8077]">Perihal</p>
            <p className="font-semibold">{q.title}</p>
            {q.assignee?.full_name ? <p className="text-xs text-[#7a5e4e]">Kontak kami: {q.assignee.full_name}{q.assignee.phone ? ` (${q.assignee.phone})` : ""}</p> : null}
          </div>
        </section>

        <table className="mt-6 w-full border-collapse text-[12px]">
          <thead>
            <tr className="bg-[#3B1F0F] text-left text-white">
              <th className="px-2 py-2 font-semibold">No</th>
              <th className="px-2 py-2 font-semibold">Item & spesifikasi</th>
              <th className="px-2 py-2 text-right font-semibold">Qty</th>
              <th className="px-2 py-2 text-right font-semibold">Harga</th>
              <th className="px-2 py-2 text-right font-semibold">Diskon</th>
              <th className="px-2 py-2 text-right font-semibold">Jumlah</th>
            </tr>
          </thead>
          <tbody>
            {q.quotation_items.map((i, idx) => (
              <tr key={i.id} className="break-inside-avoid border-b border-[#eadfd0] align-top">
                <td className="px-2 py-2">{idx + 1}</td>
                <td className="px-2 py-2">
                  <p className="font-semibold">{i.name}</p>
                  {i.specification ? <p className="whitespace-pre-wrap text-[11px] text-[#7a5e4e]">{i.specification}</p> : null}
                </td>
                <td className="whitespace-nowrap px-2 py-2 text-right">
                  {formatQty(i.quantity)} {i.unit}
                </td>
                <td className="whitespace-nowrap px-2 py-2 text-right">{formatRupiah(i.unit_price)}</td>
                <td className="whitespace-nowrap px-2 py-2 text-right">{i.discount_amount ? formatRupiah(i.discount_amount) : "-"}</td>
                <td className="whitespace-nowrap px-2 py-2 text-right font-semibold">{formatRupiah(i.line_total)}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <section className="mt-4 flex justify-end">
          <dl className="w-72 space-y-1">
            <div className="flex justify-between"><dt>Subtotal</dt><dd>{formatRupiah(q.subtotal)}</dd></div>
            {q.discount_amount ? <div className="flex justify-between"><dt>Diskon</dt><dd>− {formatRupiah(q.discount_amount)}</dd></div> : null}
            {q.additional_cost ? <div className="flex justify-between"><dt>{q.additional_cost_label || "Biaya tambahan"}</dt><dd>{formatRupiah(q.additional_cost)}</dd></div> : null}
            {q.tax_rate_bp ? <div className="flex justify-between"><dt>Pajak {bpToPercent(q.tax_rate_bp)}%</dt><dd>{formatRupiah(q.tax_amount)}</dd></div> : null}
            {q.shipping_cost ? <div className="flex justify-between"><dt>Ongkos kirim</dt><dd>{formatRupiah(q.shipping_cost)}</dd></div> : null}
            <div className="flex justify-between border-t-2 border-[#E4572E] pt-1 text-base font-bold"><dt>TOTAL</dt><dd>{formatRupiah(q.grand_total)}</dd></div>
          </dl>
        </section>

        <section className="mt-6 grid grid-cols-2 gap-6 text-[12px]">
          <div className="space-y-3">
            {q.notes ? (
              <div>
                <p className="text-xs font-semibold uppercase text-[#2E8077]">Catatan</p>
                <p className="whitespace-pre-wrap">{q.notes}</p>
              </div>
            ) : null}
            {q.terms ? (
              <div>
                <p className="text-xs font-semibold uppercase text-[#2E8077]">Syarat & ketentuan</p>
                <p className="whitespace-pre-wrap">{q.terms}</p>
              </div>
            ) : null}
            {company.bankAccounts.length > 0 ? (
              <div>
                <p className="text-xs font-semibold uppercase text-[#2E8077]">Pembayaran ke</p>
                {company.bankAccounts.map((b) => (
                  <p key={`${b.bank}-${b.accountNumber}`}>
                    {b.bank} {b.accountNumber} a.n. {b.accountName}
                  </p>
                ))}
              </div>
            ) : null}
          </div>
          <div className="flex flex-col items-end justify-end text-center">
            <p>Hormat kami,</p>
            <div className="h-20" />
            <p className="min-w-48 border-t border-[#3B1F0F] pt-1 font-semibold">{q.assignee?.full_name ?? company.name}</p>
            <p className="text-xs text-[#7a5e4e]">{company.name}</p>
          </div>
        </section>
      </article>
    </div>
  );
}

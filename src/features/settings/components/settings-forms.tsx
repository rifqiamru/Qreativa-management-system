"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Controller, useFieldArray, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Textarea } from "@/components/ui/input";
import { Field } from "@/components/ui/label";
import { QuantityInput } from "@/components/ui/money-input";
import { Checkbox } from "@/components/ui/switch";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { handleResult } from "@/lib/actions/client";
import { bumpSequenceAction, saveCompanyProfileAction, saveDocumentTypeAction, saveSalesDefaultsAction } from "../actions";
import { companyProfileSchema, salesDefaultsSchema, type CompanyProfile, type SalesDefaultsInput } from "../schemas";

export function CompanyProfileForm({ initial, canEdit }: { initial: CompanyProfile; canEdit: boolean }) {
  const router = useRouter();
  const form = useForm<CompanyProfile>({ resolver: zodResolver(companyProfileSchema), defaultValues: initial });
  const banks = useFieldArray({ control: form.control, name: "bankAccounts" });
  const e = form.formState.errors;
  return (
    <form
      className="space-y-4"
      noValidate
      onSubmit={form.handleSubmit(async (v) => {
        if (handleResult(await saveCompanyProfileAction(v), { setError: form.setError }) !== undefined) router.refresh();
      })}
    >
      <fieldset disabled={!canEdit} className="space-y-4">
        <Card>
          <CardHeader>
            <CardTitle>Identitas</CardTitle>
            <CardDescription>Ditampilkan pada kop quotation dan dokumen lain.</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4 md:grid-cols-2">
            <Field label="Nama perusahaan" htmlFor="co-name" error={e.name?.message} required>
              <Input id="co-name" {...form.register("name")} />
            </Field>
            <Field label="Tagline" htmlFor="co-tag" error={e.tagline?.message}>
              <Input id="co-tag" {...form.register("tagline")} />
            </Field>
            <Field label="Alamat" htmlFor="co-addr" error={e.address?.message} className="md:col-span-2">
              <Textarea id="co-addr" rows={2} {...form.register("address")} />
            </Field>
            <Field label="Kota" htmlFor="co-city" error={e.city?.message}>
              <Input id="co-city" {...form.register("city")} />
            </Field>
            <Field label="NPWP" htmlFor="co-npwp" error={e.npwp?.message}>
              <Input id="co-npwp" {...form.register("npwp")} />
            </Field>
            <Field label="WhatsApp" htmlFor="co-wa" error={e.whatsapp?.message}>
              <Input id="co-wa" {...form.register("whatsapp")} />
            </Field>
            <Field label="Telepon" htmlFor="co-phone" error={e.phone?.message}>
              <Input id="co-phone" {...form.register("phone")} />
            </Field>
            <Field label="Email" htmlFor="co-email" error={e.email?.message}>
              <Input id="co-email" type="email" {...form.register("email")} />
            </Field>
            <Field label="Website" htmlFor="co-web" error={e.website?.message}>
              <Input id="co-web" {...form.register("website")} />
            </Field>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex-row items-center justify-between space-y-0">
            <div>
              <CardTitle>Rekening bank</CardTitle>
              <CardDescription>Ditampilkan di quotation & sebagai pilihan rekening tujuan pembayaran.</CardDescription>
            </div>
            <Button type="button" size="sm" variant="outline" disabled={banks.fields.length >= 5} onClick={() => banks.append({ bank: "", accountNumber: "", accountName: "" })}>
              <Plus /> Rekening
            </Button>
          </CardHeader>
          <CardContent className="space-y-3">
            {banks.fields.length === 0 ? <p className="text-sm text-muted-foreground">Belum ada rekening.</p> : null}
            {banks.fields.map((f, i) => (
              <div key={f.id} className="grid gap-2 sm:grid-cols-[10rem_1fr_1fr_auto] sm:items-end">
                <Field label="Bank" htmlFor={`bank-${i}`} error={e.bankAccounts?.[i]?.bank?.message}>
                  <Input id={`bank-${i}`} {...form.register(`bankAccounts.${i}.bank`)} />
                </Field>
                <Field label="No. rekening" htmlFor={`acc-${i}`} error={e.bankAccounts?.[i]?.accountNumber?.message}>
                  <Input id={`acc-${i}`} inputMode="numeric" {...form.register(`bankAccounts.${i}.accountNumber`)} />
                </Field>
                <Field label="Atas nama" htmlFor={`an-${i}`} error={e.bankAccounts?.[i]?.accountName?.message}>
                  <Input id={`an-${i}`} {...form.register(`bankAccounts.${i}.accountName`)} />
                </Field>
                <Button type="button" variant="ghost" size="icon" aria-label="Hapus rekening" onClick={() => banks.remove(i)}>
                  <Trash2 />
                </Button>
              </div>
            ))}
          </CardContent>
        </Card>
        {canEdit ? (
          <div className="flex justify-end">
            <Button type="submit" loading={form.formState.isSubmitting}>
              Simpan profil perusahaan
            </Button>
          </div>
        ) : null}
      </fieldset>
    </form>
  );
}

export function SalesDefaultsForm({ initial, canEdit }: { initial: SalesDefaultsInput; canEdit: boolean }) {
  const router = useRouter();
  const form = useForm<SalesDefaultsInput>({ resolver: zodResolver(salesDefaultsSchema), defaultValues: initial });
  const e = form.formState.errors;
  return (
    <form
      noValidate
      onSubmit={form.handleSubmit(async (v) => {
        if (handleResult(await saveSalesDefaultsAction(v), { setError: form.setError }) !== undefined) router.refresh();
      })}
    >
      <Card>
        <CardHeader>
          <CardTitle>Bawaan penawaran & pesanan</CardTitle>
          <CardDescription>Nilai awal saat membuat quotation/pesanan. Tetap dapat diubah per dokumen.</CardDescription>
        </CardHeader>
        <CardContent>
          <fieldset disabled={!canEdit} className="grid gap-4 md:grid-cols-3">
            <Field label="Masa berlaku quotation (hari)" htmlFor="sd-days" error={e.quotationValidityDays?.message}>
              <Controller control={form.control} name="quotationValidityDays" render={({ field }) => <QuantityInput id="sd-days" decimals={false} value={field.value} onValueChange={(v) => field.onChange(Math.trunc(v ?? 0))} />} />
            </Field>
            <Field label="Pajak bawaan (%)" htmlFor="sd-tax" error={e.defaultTaxPercent?.message}>
              <Controller control={form.control} name="defaultTaxPercent" render={({ field }) => <QuantityInput id="sd-tax" value={field.value} onValueChange={(v) => field.onChange(v ?? 0)} />} />
            </Field>
            <Field label="Minimal DP (%)" htmlFor="sd-dp" error={e.minDownPaymentPercent?.message} hint="Panduan untuk tim sales">
              <Controller control={form.control} name="minDownPaymentPercent" render={({ field }) => <QuantityInput id="sd-dp" decimals={false} value={field.value} onValueChange={(v) => field.onChange(Math.trunc(v ?? 0))} />} />
            </Field>
            <Field label="Syarat & ketentuan bawaan" htmlFor="sd-terms" error={e.quotationTerms?.message} className="md:col-span-3">
              <Textarea id="sd-terms" rows={4} {...form.register("quotationTerms")} />
            </Field>
            {canEdit ? (
              <div className="flex justify-end md:col-span-3">
                <Button type="submit" loading={form.formState.isSubmitting}>
                  Simpan
                </Button>
              </div>
            ) : null}
          </fieldset>
        </CardContent>
      </Card>
    </form>
  );
}

export interface NumberingRow {
  docType: "customer" | "lead" | "quotation" | "order" | "payment";
  name: string;
  prefix: string;
  code: string;
  padding: number;
  yearlyReset: boolean;
  preview: string | null;
  sequences: { id: string; periodYear: number; lastNumber: number }[];
}

function NumberingEditor({ row, canEdit }: { row: NumberingRow; canEdit: boolean }) {
  const router = useRouter();
  const [v, setV] = useState({ prefix: row.prefix, code: row.code, padding: row.padding, yearlyReset: row.yearlyReset });
  const [busy, setBusy] = useState(false);
  const [bump, setBump] = useState<Record<string, number>>({});
  return (
    <Card>
      <CardHeader>
        <CardTitle>{row.name}</CardTitle>
        <CardDescription>
          Nomor berikutnya: <span className="font-mono font-medium text-foreground">{row.preview ?? "—"}</span>
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <fieldset disabled={!canEdit} className="grid gap-3 sm:grid-cols-[1fr_1fr_8rem]">
          <Field label="Prefix" htmlFor={`${row.docType}-prefix`}>
            <Input id={`${row.docType}-prefix`} className="uppercase" value={v.prefix} onChange={(e) => setV({ ...v, prefix: e.target.value })} />
          </Field>
          <Field label="Kode dokumen" htmlFor={`${row.docType}-code`}>
            <Input id={`${row.docType}-code`} className="uppercase" value={v.code} onChange={(e) => setV({ ...v, code: e.target.value })} />
          </Field>
          <Field label="Digit" htmlFor={`${row.docType}-pad`}>
            <QuantityInput id={`${row.docType}-pad`} decimals={false} value={v.padding} onValueChange={(n) => setV({ ...v, padding: Math.trunc(n ?? 0) })} />
          </Field>
          <label className="flex items-center gap-2 text-sm sm:col-span-2">
            <Checkbox checked={v.yearlyReset} onChange={(e) => setV({ ...v, yearlyReset: e.target.checked })} /> Reset nomor urut setiap tahun (format …/TAHUN/0001)
          </label>
          {canEdit ? (
            <Button
              type="button"
              size="sm"
              loading={busy}
              onClick={async () => {
                setBusy(true);
                const r = await saveDocumentTypeAction({ docType: row.docType, ...v });
                setBusy(false);
                if (handleResult(r) !== undefined) router.refresh();
              }}
            >
              Simpan format
            </Button>
          ) : null}
        </fieldset>
        {row.sequences.length > 0 ? (
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead>Periode</TableHead>
                <TableHead className="text-right">Nomor terakhir terbit</TableHead>
                {canEdit ? <TableHead className="text-right">Lompati ke</TableHead> : null}
              </TableRow>
            </TableHeader>
            <TableBody>
              {row.sequences.map((s) => (
                <TableRow key={s.id}>
                  <TableCell>{s.periodYear === 0 ? "Tanpa reset" : s.periodYear}</TableCell>
                  <TableCell className="text-right font-mono tabular-nums">{s.lastNumber}</TableCell>
                  {canEdit ? (
                    <TableCell>
                      <span className="flex justify-end gap-2">
                        <QuantityInput
                          aria-label="Nomor urut baru"
                          decimals={false}
                          className="h-8 w-28"
                          value={bump[s.id] ?? null}
                          onValueChange={(n) => setBump({ ...bump, [s.id]: Math.trunc(n ?? 0) })}
                        />
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={!bump[s.id] || (bump[s.id] ?? 0) <= s.lastNumber}
                          onClick={async () => {
                            const r = await bumpSequenceAction({ sequenceId: s.id, lastNumber: bump[s.id] });
                            if (handleResult(r) !== undefined) router.refresh();
                          }}
                        >
                          Terapkan
                        </Button>
                      </span>
                    </TableCell>
                  ) : null}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        ) : (
          <p className="text-sm text-muted-foreground">Belum ada nomor yang terbit.</p>
        )}
      </CardContent>
    </Card>
  );
}

export function NumberingSettings({ rows, canEdit }: { rows: NumberingRow[]; canEdit: boolean }) {
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      {rows.map((r) => (
        <NumberingEditor key={r.docType} row={r} canEdit={canEdit} />
      ))}
    </div>
  );
}

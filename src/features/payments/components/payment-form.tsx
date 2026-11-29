"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Paperclip, Plus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Sheet } from "@/components/ui/dialog";
import { Input, NativeSelect, Textarea } from "@/components/ui/input";
import { Field } from "@/components/ui/label";
import { MoneyInput } from "@/components/ui/money-input";
import { handleResult } from "@/lib/actions/client";
import { IMAGE_TYPES, uploadPrivateFile } from "@/lib/storage-client";
import { todayInTz } from "@/lib/utils/dates";
import { formatRupiah } from "@/lib/utils/money";
import { recordPaymentAction } from "@/features/sales/actions";
import { PAYMENT_METHODS, PAYMENT_TYPES } from "@/features/sales/constants";
import { paymentSchema, type PaymentFormInput, type PaymentValues } from "@/features/sales/schemas";

export function RecordPaymentButton({
  orderId,
  balanceDue,
  hasVerified,
  bankAccounts,
}: {
  orderId: string;
  balanceDue: number;
  hasVerified: boolean;
  bankAccounts: string[];
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [fileName, setFileName] = useState<string | null>(null);
  const defaults: PaymentFormInput = {
    orderId,
    paymentType: hasVerified ? "settlement" : "down_payment",
    method: "bank_transfer",
    amount: balanceDue > 0 ? balanceDue : 0,
    paymentDate: todayInTz(),
    destinationAccount: bankAccounts[0] ?? "",
    payerName: "",
    referenceNo: "",
    proofPath: "",
    notes: "",
  };
  const form = useForm<PaymentFormInput, unknown, PaymentValues>({ resolver: zodResolver(paymentSchema), defaultValues: defaults });
  const { errors, isSubmitting } = form.formState;
  const amount = useWatch({ control: form.control, name: "amount" });

  return (
    <>
      <Button size="sm" onClick={() => { form.reset(defaults); setFileName(null); setOpen(true); }}>
        <Plus /> Catat pembayaran
      </Button>
      <Sheet open={open} onOpenChange={setOpen} title="Catat pembayaran" description="Pembayaran berstatus pending dan belum dihitung sebagai uang diterima sampai diverifikasi Finance.">
        <form
          className="space-y-4"
          noValidate
          onSubmit={form.handleSubmit(async () => {
            const r = await recordPaymentAction(form.getValues());
            if (handleResult(r, { setError: form.setError })) {
              setOpen(false);
              router.refresh();
            }
          })}
        >
          <div className="rounded-lg bg-muted p-3 text-sm">
            Sisa tagihan: <span className="font-semibold tabular-nums">{formatRupiah(balanceDue)}</span>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Jenis pembayaran" htmlFor="pay-type" required>
              <NativeSelect id="pay-type" {...form.register("paymentType")}>
                {PAYMENT_TYPES.map((t) => (
                  <option key={t.value} value={t.value}>
                    {t.label}
                  </option>
                ))}
              </NativeSelect>
            </Field>
            <Field label="Metode" htmlFor="pay-method" required>
              <NativeSelect id="pay-method" {...form.register("method")}>
                {PAYMENT_METHODS.map((m) => (
                  <option key={m.value} value={m.value}>
                    {m.label}
                  </option>
                ))}
              </NativeSelect>
            </Field>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Nominal" htmlFor="pay-amount" error={errors.amount?.message} required>
              <Controller control={form.control} name="amount" render={({ field }) => <MoneyInput id="pay-amount" value={field.value} onValueChange={(v) => field.onChange(v ?? 0)} />} />
            </Field>
            <Field label="Tanggal bayar" htmlFor="pay-date" error={errors.paymentDate?.message} required>
              <Input id="pay-date" type="date" {...form.register("paymentDate")} />
            </Field>
          </div>
          {amount > balanceDue ? <p className="text-xs text-warning-foreground">Nominal melebihi sisa tagihan; verifikasi akan ditolak sistem.</p> : null}
          <Field label="Rekening tujuan" htmlFor="pay-dest" error={errors.destinationAccount?.message}>
            <Input id="pay-dest" list="qms-bank-accounts" {...form.register("destinationAccount")} />
            <datalist id="qms-bank-accounts">
              {bankAccounts.map((b) => (
                <option key={b} value={b} />
              ))}
            </datalist>
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Nama pengirim" htmlFor="pay-payer" error={errors.payerName?.message}>
              <Input id="pay-payer" {...form.register("payerName")} />
            </Field>
            <Field label="No. referensi" htmlFor="pay-ref" error={errors.referenceNo?.message}>
              <Input id="pay-ref" {...form.register("referenceNo")} />
            </Field>
          </div>
          <Field label="Bukti pembayaran" htmlFor="pay-proof" error={errors.proofPath?.message} hint="Gambar atau PDF, maks 20 MB">
            <label className="flex cursor-pointer items-center gap-2 rounded-md border border-dashed px-3 py-2 text-sm hover:bg-muted">
              <Paperclip className="size-4" /> {uploading ? "Mengunggah…" : (fileName ?? "Pilih file")}
              <input
                id="pay-proof"
                type="file"
                className="sr-only"
                accept={[...IMAGE_TYPES, "application/pdf"].join(",")}
                disabled={uploading}
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  e.target.value = "";
                  if (!file) return;
                  setUploading(true);
                  const r = await uploadPrivateFile(`payments/${orderId}`, file, [...IMAGE_TYPES, "application/pdf"]);
                  setUploading(false);
                  if ("error" in r) return void toast.error(r.error);
                  form.setValue("proofPath", r.path);
                  setFileName(file.name);
                }}
              />
            </label>
          </Field>
          <Field label="Catatan" htmlFor="pay-notes" error={errors.notes?.message}>
            <Textarea id="pay-notes" {...form.register("notes")} />
          </Field>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Batal
            </Button>
            <Button type="submit" loading={isSubmitting} disabled={uploading}>
              Simpan (pending)
            </Button>
          </div>
        </form>
      </Sheet>
    </>
  );
}

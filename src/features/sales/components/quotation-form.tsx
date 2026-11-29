"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm, type Control, type FieldErrors, type UseFormRegister } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Textarea } from "@/components/ui/input";
import { Field } from "@/components/ui/label";
import { CustomerCombobox } from "@/components/forms/customer-combobox";
import { UserSelect } from "@/components/forms/user-select";
import { handleResult } from "@/lib/actions/client";
import type { UserOption } from "@/features/shared/users.server";
import { saveQuotationAction } from "../actions";
import { quotationSchema, type QuotationFormInput, type QuotationValues } from "../schemas";
import { ItemsEditor, TotalsCard, type DocumentFormShape } from "./items-editor";

export function QuotationForm({
  initial,
  initialCustomer,
  leadLabel,
  users,
}: {
  initial: QuotationFormInput;
  initialCustomer: { id: string; label: string } | null;
  leadLabel?: string | null;
  users: UserOption[];
}) {
  const router = useRouter();
  const [customer, setCustomer] = useState(initialCustomer);
  const form = useForm<QuotationFormInput, unknown, QuotationValues>({ resolver: zodResolver(quotationSchema), defaultValues: initial });
  const { errors, isSubmitting } = form.formState;
  const docControl = form.control as unknown as Control<DocumentFormShape>;
  const docRegister = form.register as unknown as UseFormRegister<DocumentFormShape>;
  const docErrors = errors as FieldErrors<DocumentFormShape>;

  return (
    <form
      noValidate
      className="space-y-4"
      onSubmit={form.handleSubmit(async () => {
        const data = handleResult(await saveQuotationAction(form.getValues()), { setError: form.setError });
        if (data) {
          router.push(`/quotations/${data.id}`);
          router.refresh();
        }
      })}
    >
      <div className="grid gap-4 xl:grid-cols-[1fr_22rem]">
        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Informasi penawaran</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-4 md:grid-cols-2">
              <Field label="Pelanggan" htmlFor="customer" error={errors.customerId?.message} required className="md:col-span-2">
                <CustomerCombobox
                  id="customer"
                  value={customer}
                  invalid={!!errors.customerId}
                  onChange={(c) => {
                    setCustomer(c ? { id: c.id, label: c.name } : null);
                    form.setValue("customerId", c?.id ?? "", { shouldValidate: true });
                  }}
                />
              </Field>
              {leadLabel ? <p className="text-sm text-muted-foreground md:col-span-2">Terkait prospek: {leadLabel}</p> : null}
              <Field label="Judul / nama proyek" htmlFor="title" error={errors.title?.message} required className="md:col-span-2">
                <Input id="title" placeholder="mis. Seminar kit Rakernas 2026" {...form.register("title")} />
              </Field>
              <Field label="Nama kontak (Up.)" htmlFor="contactName" error={errors.contactName?.message}>
                <Input id="contactName" {...form.register("contactName")} />
              </Field>
              <Field label="Penanggung jawab" htmlFor="assignedTo">
                <UserSelect id="assignedTo" users={users} {...form.register("assignedTo")} />
              </Field>
              <Field label="Tanggal quotation" htmlFor="quotationDate" error={errors.quotationDate?.message} required>
                <Input id="quotationDate" type="date" {...form.register("quotationDate")} />
              </Field>
              <Field label="Berlaku sampai" htmlFor="validUntil" error={errors.validUntil?.message} required>
                <Input id="validUntil" type="date" {...form.register("validUntil")} />
              </Field>
            </CardContent>
          </Card>
          <ItemsEditor control={docControl} register={docRegister} errors={docErrors} mode="quotation" />
          <Card>
            <CardHeader>
              <CardTitle>Catatan & ketentuan</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-4 md:grid-cols-2">
              <Field label="Catatan untuk pelanggan" htmlFor="notes" error={errors.notes?.message}>
                <Textarea id="notes" rows={4} {...form.register("notes")} />
              </Field>
              <Field label="Syarat & ketentuan" htmlFor="terms" error={errors.terms?.message}>
                <Textarea id="terms" rows={4} {...form.register("terms")} />
              </Field>
            </CardContent>
          </Card>
        </div>
        <div className="space-y-4 xl:sticky xl:top-20 xl:self-start">
          <TotalsCard control={docControl} register={docRegister} errors={docErrors} />
          <Button type="submit" size="lg" className="w-full" loading={isSubmitting}>
            <Save /> Simpan quotation
          </Button>
          <Button type="button" variant="outline" className="w-full" onClick={() => router.back()}>
            Batal
          </Button>
        </div>
      </div>
    </form>
  );
}

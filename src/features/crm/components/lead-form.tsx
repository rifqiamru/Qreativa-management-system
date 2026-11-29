"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Pencil, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet } from "@/components/ui/dialog";
import { Input, NativeSelect, Textarea } from "@/components/ui/input";
import { Field } from "@/components/ui/label";
import { MoneyInput, QuantityInput } from "@/components/ui/money-input";
import { UserSelect } from "@/components/forms/user-select";
import { handleResult } from "@/lib/actions/client";
import type { UserOption } from "@/features/shared/users.server";
import { saveLeadAction } from "../actions";
import { CUSTOMER_TYPES, LEAD_SOURCES } from "../constants";
import { leadSchema, type LeadFormInput, type LeadValues } from "../schemas";

export function emptyLead(assignedTo: string): LeadFormInput {
  return {
    id: "", name: "", companyName: "", customerType: "individual", phone: "", whatsapp: "", email: "", source: "whatsapp", needs: "",
    estimatedBudget: null, estimatedQuantity: null, targetDate: "", assignedTo, nextFollowUpAt: "", notes: "",
  };
}

export function LeadFormButton({ users, initial, currentUserId }: { users: UserOption[]; initial?: LeadFormInput; currentUserId: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const editing = Boolean(initial?.id);
  const form = useForm<LeadFormInput, unknown, LeadValues>({ resolver: zodResolver(leadSchema), defaultValues: initial ?? emptyLead(currentUserId) });
  const { errors, isSubmitting } = form.formState;

  async function onSubmit() {
    const data = handleResult(await saveLeadAction(form.getValues()), { setError: form.setError });
    if (!data) return;
    setOpen(false);
    if (editing) router.refresh();
    else {
      form.reset(emptyLead(currentUserId));
      router.push(`/leads/${data.id}`);
    }
  }

  return (
    <>
      <Button variant={editing ? "outline" : "default"} onClick={() => setOpen(true)}>
        {editing ? <Pencil /> : <Plus />} {editing ? "Edit" : "Tambah prospek"}
      </Button>
      <Sheet open={open} onOpenChange={setOpen} title={editing ? "Edit prospek" : "Prospek baru"}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <Field label="Nama kontak" htmlFor="l-name" error={errors.name?.message} required>
            <Input id="l-name" {...form.register("name")} />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Jenis" htmlFor="l-type">
              <NativeSelect id="l-type" {...form.register("customerType")}>
                {CUSTOMER_TYPES.map((t) => (
                  <option key={t.value} value={t.value}>
                    {t.label}
                  </option>
                ))}
              </NativeSelect>
            </Field>
            <Field label="Perusahaan / instansi" htmlFor="l-company" error={errors.companyName?.message}>
              <Input id="l-company" {...form.register("companyName")} />
            </Field>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="WhatsApp" htmlFor="l-wa" error={errors.whatsapp?.message}>
              <Input id="l-wa" inputMode="tel" {...form.register("whatsapp")} />
            </Field>
            <Field label="Email" htmlFor="l-email" error={errors.email?.message}>
              <Input id="l-email" type="email" {...form.register("email")} />
            </Field>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Sumber prospek" htmlFor="l-source" required>
              <NativeSelect id="l-source" {...form.register("source")}>
                {LEAD_SOURCES.map((s) => (
                  <option key={s.value} value={s.value}>
                    {s.label}
                  </option>
                ))}
              </NativeSelect>
            </Field>
            <Field label="Penanggung jawab" htmlFor="l-assigned">
              <UserSelect id="l-assigned" users={users} {...form.register("assignedTo")} />
            </Field>
          </div>
          <Field label="Kebutuhan pelanggan" htmlFor="l-needs" error={errors.needs?.message} hint="Produk, jumlah, spesifikasi, acara, dsb.">
            <Textarea id="l-needs" rows={3} {...form.register("needs")} />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Estimasi anggaran" htmlFor="l-budget" error={errors.estimatedBudget?.message}>
              <Controller control={form.control} name="estimatedBudget" render={({ field }) => <MoneyInput id="l-budget" value={field.value} onValueChange={field.onChange} />} />
            </Field>
            <Field label="Estimasi kuantitas" htmlFor="l-qty" error={errors.estimatedQuantity?.message}>
              <Controller control={form.control} name="estimatedQuantity" render={({ field }) => <QuantityInput id="l-qty" value={field.value} onValueChange={field.onChange} />} />
            </Field>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Target tanggal pemesanan" htmlFor="l-target" error={errors.targetDate?.message}>
              <Input id="l-target" type="date" {...form.register("targetDate")} />
            </Field>
            <Field label="Jadwal follow-up" htmlFor="l-follow" error={errors.nextFollowUpAt?.message}>
              <Input id="l-follow" type="datetime-local" {...form.register("nextFollowUpAt")} />
            </Field>
          </div>
          <Field label="Catatan" htmlFor="l-notes" error={errors.notes?.message}>
            <Textarea id="l-notes" {...form.register("notes")} />
          </Field>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Batal
            </Button>
            <Button type="submit" loading={isSubmitting}>
              Simpan
            </Button>
          </div>
        </form>
      </Sheet>
    </>
  );
}

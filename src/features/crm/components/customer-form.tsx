"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Pencil, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet } from "@/components/ui/dialog";
import { Input, NativeSelect, Textarea } from "@/components/ui/input";
import { Field } from "@/components/ui/label";
import { UserSelect } from "@/components/forms/user-select";
import { handleResult } from "@/lib/actions/client";
import type { UserOption } from "@/features/shared/users.server";
import { saveCustomerAction } from "../actions";
import { CUSTOMER_TYPES } from "../constants";
import { customerSchema, type CustomerFormInput, type CustomerValues } from "../schemas";

const EMPTY: CustomerFormInput = {
  id: "", name: "", customerType: "individual", companyName: "", phone: "", whatsapp: "", email: "", address: "",
  city: "", province: "", postalCode: "", taxId: "", notes: "", accountManagerId: "",
};

export function CustomerFormButton({ users, initial, onSaved }: { users: UserOption[]; initial?: CustomerFormInput; onSaved?: (id: string) => void }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const editing = Boolean(initial?.id);
  const form = useForm<CustomerFormInput, unknown, CustomerValues>({ resolver: zodResolver(customerSchema), defaultValues: initial ?? EMPTY });
  const { errors, isSubmitting } = form.formState;
  const type = useWatch({ control: form.control, name: "customerType" });

  async function onSubmit() {
    const data = handleResult(await saveCustomerAction(form.getValues()), { setError: form.setError });
    if (!data) return;
    setOpen(false);
    if (!editing) form.reset(EMPTY);
    if (onSaved) onSaved(data.id);
    else if (!editing) router.push(`/customers/${data.id}`);
    else router.refresh();
  }

  return (
    <>
      <Button variant={editing ? "outline" : "default"} onClick={() => setOpen(true)}>
        {editing ? <Pencil /> : <Plus />} {editing ? "Edit" : "Tambah pelanggan"}
      </Button>
      <Sheet open={open} onOpenChange={setOpen} title={editing ? "Edit pelanggan" : "Pelanggan baru"} description="Nomor pelanggan dibuat otomatis oleh sistem.">
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Jenis pelanggan" htmlFor="customerType" required>
              <NativeSelect id="customerType" {...form.register("customerType")}>
                {CUSTOMER_TYPES.map((t) => (
                  <option key={t.value} value={t.value}>
                    {t.label}
                  </option>
                ))}
              </NativeSelect>
            </Field>
            <Field label="Account manager" htmlFor="accountManagerId">
              <UserSelect id="accountManagerId" users={users} {...form.register("accountManagerId")} />
            </Field>
          </div>
          <Field label={type === "individual" ? "Nama pelanggan" : "Nama pelanggan / instansi"} htmlFor="name" error={errors.name?.message} required>
            <Input id="name" aria-invalid={!!errors.name} {...form.register("name")} />
          </Field>
          {type !== "individual" ? (
            <Field label="Nama perusahaan / lembaga (resmi)" htmlFor="companyName" error={errors.companyName?.message}>
              <Input id="companyName" {...form.register("companyName")} />
            </Field>
          ) : null}
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="WhatsApp" htmlFor="whatsapp" error={errors.whatsapp?.message}>
              <Input id="whatsapp" inputMode="tel" placeholder="0812…" {...form.register("whatsapp")} />
            </Field>
            <Field label="Telepon" htmlFor="phone" error={errors.phone?.message}>
              <Input id="phone" inputMode="tel" {...form.register("phone")} />
            </Field>
          </div>
          <Field label="Email" htmlFor="email" error={errors.email?.message}>
            <Input id="email" type="email" {...form.register("email")} />
          </Field>
          <Field label="Alamat" htmlFor="address" error={errors.address?.message}>
            <Textarea id="address" rows={2} {...form.register("address")} />
          </Field>
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Kota" htmlFor="city" error={errors.city?.message}>
              <Input id="city" {...form.register("city")} />
            </Field>
            <Field label="Provinsi" htmlFor="province" error={errors.province?.message}>
              <Input id="province" {...form.register("province")} />
            </Field>
            <Field label="Kode pos" htmlFor="postalCode" error={errors.postalCode?.message}>
              <Input id="postalCode" inputMode="numeric" {...form.register("postalCode")} />
            </Field>
          </div>
          <Field label="NPWP" htmlFor="taxId" error={errors.taxId?.message}>
            <Input id="taxId" {...form.register("taxId")} />
          </Field>
          <Field label="Catatan" htmlFor="notes" error={errors.notes?.message}>
            <Textarea id="notes" {...form.register("notes")} />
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

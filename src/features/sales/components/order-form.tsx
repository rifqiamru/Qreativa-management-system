"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm, type Control, type FieldErrors, type UseFormRegister } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Lock, Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Textarea } from "@/components/ui/input";
import { Field } from "@/components/ui/label";
import { CustomerCombobox } from "@/components/forms/customer-combobox";
import { UserSelect } from "@/components/forms/user-select";
import { handleResult } from "@/lib/actions/client";
import type { UserOption } from "@/features/shared/users.server";
import { saveOrderAction } from "../actions";
import { orderSchema, type OrderFormInput, type OrderValues } from "../schemas";
import { ItemsEditor, TotalsCard, type DocumentFormShape } from "./items-editor";

export function OrderForm({
  initial,
  initialCustomer,
  users,
  financialLocked = false,
  customerLocked = false,
}: {
  initial: OrderFormInput;
  initialCustomer: { id: string; label: string } | null;
  users: UserOption[];
  financialLocked?: boolean;
  customerLocked?: boolean;
}) {
  const router = useRouter();
  const [customer, setCustomer] = useState(initialCustomer);
  const form = useForm<OrderFormInput, unknown, OrderValues>({ resolver: zodResolver(orderSchema), defaultValues: initial });
  const { errors, isSubmitting } = form.formState;
  const docControl = form.control as unknown as Control<DocumentFormShape>;
  const docRegister = form.register as unknown as UseFormRegister<DocumentFormShape>;
  const docErrors = errors as FieldErrors<DocumentFormShape>;

  return (
    <form
      noValidate
      className="space-y-4"
      onSubmit={form.handleSubmit(async () => {
        const data = handleResult(await saveOrderAction(form.getValues()), { setError: form.setError });
        if (data) {
          router.push(`/orders/${data.id}`);
          router.refresh();
        }
      })}
    >
      {financialLocked ? (
        <p className="flex items-center gap-2 rounded-lg border border-warning/40 bg-warning/10 px-3 py-2 text-sm text-warning-foreground">
          <Lock className="size-4" /> Produksi sudah dimulai: item dan nilai transaksi terkunci. Anda masih dapat mengubah judul, deadline, PIC, alamat, dan catatan.
        </p>
      ) : null}
      <div className="grid gap-4 xl:grid-cols-[1fr_22rem]">
        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Informasi pesanan</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-4 md:grid-cols-2">
              <Field label="Pelanggan" htmlFor="customer" error={errors.customerId?.message} required className="md:col-span-2">
                <CustomerCombobox
                  id="customer"
                  value={customer}
                  disabled={financialLocked || customerLocked}
                  invalid={!!errors.customerId}
                  onChange={(c) => {
                    setCustomer(c ? { id: c.id, label: c.name } : null);
                    form.setValue("customerId", c?.id ?? "", { shouldValidate: true });
                    if (c?.address && !form.getValues("shippingAddress")) form.setValue("shippingAddress", c.address);
                  }}
                />
              </Field>
              <Field label="Judul pesanan" htmlFor="title" error={errors.title?.message} required className="md:col-span-2">
                <Input id="title" {...form.register("title")} />
              </Field>
              <Field label="Tanggal pesanan" htmlFor="orderDate" error={errors.orderDate?.message} required>
                <Input id="orderDate" type="date" disabled={financialLocked} {...form.register("orderDate")} />
              </Field>
              <Field label="Deadline" htmlFor="deadline" error={errors.deadline?.message}>
                <Input id="deadline" type="date" {...form.register("deadline")} />
              </Field>
              <Field label="Penanggung jawab" htmlFor="assignedTo">
                <UserSelect id="assignedTo" users={users} {...form.register("assignedTo")} />
              </Field>
              <Field label="Alamat pengiriman" htmlFor="shippingAddress" error={errors.shippingAddress?.message} className="md:col-span-2">
                <Textarea id="shippingAddress" rows={2} {...form.register("shippingAddress")} />
              </Field>
            </CardContent>
          </Card>
          <ItemsEditor control={docControl} register={docRegister} errors={docErrors} mode="order" disabled={financialLocked} />
          <Card>
            <CardHeader>
              <CardTitle>Catatan</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-4 md:grid-cols-2">
              <Field label="Catatan pelanggan" htmlFor="customerNotes" error={errors.customerNotes?.message}>
                <Textarea id="customerNotes" rows={4} {...form.register("customerNotes")} />
              </Field>
              <Field label="Catatan internal" htmlFor="internalNotes" error={errors.internalNotes?.message} hint="Tidak ditampilkan ke pelanggan">
                <Textarea id="internalNotes" rows={4} {...form.register("internalNotes")} />
              </Field>
            </CardContent>
          </Card>
        </div>
        <div className="space-y-4 xl:sticky xl:top-20 xl:self-start">
          <TotalsCard control={docControl} register={docRegister} errors={docErrors} disabled={financialLocked} />
          <Button type="submit" size="lg" className="w-full" loading={isSubmitting}>
            <Save /> Simpan pesanan
          </Button>
          <Button type="button" variant="outline" className="w-full" onClick={() => router.back()}>
            Batal
          </Button>
        </div>
      </div>
    </form>
  );
}

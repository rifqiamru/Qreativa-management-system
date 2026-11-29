"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { MapPin, Pencil, Plus, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Sheet } from "@/components/ui/dialog";
import { Input, Textarea } from "@/components/ui/input";
import { Field } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/switch";
import { EmptyState } from "@/components/ui/states";
import { ConfirmActionButton } from "@/components/forms/confirm-action-button";
import { handleResult } from "@/lib/actions/client";
import type { Tables } from "@/types/database";
import { deleteAddressAction, saveAddressAction } from "../actions";
import { addressSchema, type AddressFormInput, type AddressValues } from "../schemas";

type Address = Tables<"customer_addresses">;

export function AddressesPanel({ customerId, addresses, canManage }: { customerId: string; addresses: Address[]; canManage: boolean }) {
  const router = useRouter();
  const [editing, setEditing] = useState<Address | null>(null);
  const [open, setOpen] = useState(false);
  const form = useForm<AddressFormInput, unknown, AddressValues>({
    resolver: zodResolver(addressSchema),
    values: {
      id: editing?.id ?? "",
      customerId,
      label: editing?.label ?? "",
      recipientName: editing?.recipient_name ?? "",
      phone: editing?.phone ?? "",
      address: editing?.address ?? "",
      city: editing?.city ?? "",
      province: editing?.province ?? "",
      postalCode: editing?.postal_code ?? "",
      isDefault: editing?.is_default ?? addresses.length === 0,
    },
  });
  const { errors, isSubmitting } = form.formState;

  return (
    <div className="space-y-3">
      {canManage ? (
        <div className="flex justify-end">
          <Button
            size="sm"
            onClick={() => {
              setEditing(null);
              setOpen(true);
            }}
          >
            <Plus /> Tambah alamat
          </Button>
        </div>
      ) : null}
      {addresses.length === 0 ? (
        <EmptyState icon={MapPin} title="Belum ada alamat tambahan" description="Simpan alamat kantor, gudang, atau lokasi pengiriman." />
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {addresses.map((a) => (
            <Card key={a.id}>
              <CardContent className="space-y-1 p-4 sm:p-4">
                <div className="flex items-start justify-between gap-2">
                  <p className="font-medium">
                    {a.label} {a.is_default ? <Badge variant="teal">Utama</Badge> : null}
                  </p>
                  {canManage ? (
                    <div className="flex gap-1">
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        aria-label="Edit alamat"
                        onClick={() => {
                          setEditing(a);
                          setOpen(true);
                        }}
                      >
                        <Pencil />
                      </Button>
                      <ConfirmActionButton variant="ghost" size="icon-sm" aria-label="Hapus alamat" title={`Hapus alamat ${a.label}?`} destructive confirmLabel="Hapus" action={() => deleteAddressAction(a.id, customerId)}>
                        <Trash2 />
                      </ConfirmActionButton>
                    </div>
                  ) : null}
                </div>
                <p className="text-sm">{a.address}</p>
                <p className="text-sm text-muted-foreground">{[a.city, a.province, a.postal_code].filter(Boolean).join(", ")}</p>
                {a.recipient_name || a.phone ? <p className="text-xs text-muted-foreground">Penerima: {[a.recipient_name, a.phone].filter(Boolean).join(" · ")}</p> : null}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
      <Sheet open={open} onOpenChange={setOpen} title={editing ? "Edit alamat" : "Alamat baru"}>
        <form
          className="space-y-4"
          noValidate
          onSubmit={form.handleSubmit(async () => {
            const r = await saveAddressAction(form.getValues());
            handleResult(r, { setError: form.setError });
            if (r.ok) {
              setOpen(false);
              router.refresh();
            }
          })}
        >
          <Field label="Label" htmlFor="a-label" error={errors.label?.message} hint="mis. Kantor pusat, Gudang" required>
            <Input id="a-label" {...form.register("label")} />
          </Field>
          <Field label="Alamat lengkap" htmlFor="a-address" error={errors.address?.message} required>
            <Textarea id="a-address" {...form.register("address")} />
          </Field>
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Kota" htmlFor="a-city" error={errors.city?.message}>
              <Input id="a-city" {...form.register("city")} />
            </Field>
            <Field label="Provinsi" htmlFor="a-prov" error={errors.province?.message}>
              <Input id="a-prov" {...form.register("province")} />
            </Field>
            <Field label="Kode pos" htmlFor="a-postal" error={errors.postalCode?.message}>
              <Input id="a-postal" inputMode="numeric" {...form.register("postalCode")} />
            </Field>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Nama penerima" htmlFor="a-recipient" error={errors.recipientName?.message}>
              <Input id="a-recipient" {...form.register("recipientName")} />
            </Field>
            <Field label="Telepon penerima" htmlFor="a-phone" error={errors.phone?.message}>
              <Input id="a-phone" inputMode="tel" {...form.register("phone")} />
            </Field>
          </div>
          <label className="flex items-center gap-2 text-sm">
            <Checkbox {...form.register("isDefault")} /> Jadikan alamat utama
          </label>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Batal
            </Button>
            <Button type="submit" loading={isSubmitting}>
              Simpan
            </Button>
          </div>
        </form>
      </Sheet>
    </div>
  );
}

"use client";
import { Controller, useFieldArray, useWatch, type Control, type FieldErrors, type UseFormRegister } from "react-hook-form";
import { GripVertical, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, NativeSelect, Textarea } from "@/components/ui/input";
import { Field } from "@/components/ui/label";
import { MoneyInput, QuantityInput } from "@/components/ui/money-input";
import { Checkbox } from "@/components/ui/switch";
import { ProductPicker } from "@/components/forms/product-picker";
import { formatRupiah } from "@/lib/utils/money";
import { PRODUCTION_METHODS } from "../constants";
import { computeTotals } from "../pricing";
import type { ItemFormInput } from "../schemas";

export interface DocumentFormShape {
  items: ItemFormInput[];
  discountAmount: number;
  additionalCost: number;
  additionalCostLabel: string;
  shippingCost: number;
  taxRatePercent: number;
}

export function emptyItem(): ItemFormInput {
  return { id: "", productId: "", name: "", specification: "", quantity: 1, unit: "pcs", unitPrice: 0, discountAmount: 0, productionMethod: "internal", requiresDesign: true, notes: "" };
}

/** Live totals using the same pricing engine as the database triggers. */
export function useDocumentTotals(control: Control<DocumentFormShape>) {
  const items = useWatch({ control, name: "items" }) ?? [];
  const [discountAmount, additionalCost, shippingCost, taxRatePercent] = useWatch({ control, name: ["discountAmount", "additionalCost", "shippingCost", "taxRatePercent"] });
  const safe = (n: unknown) => (typeof n === "number" && Number.isFinite(n) && n >= 0 ? n : 0);
  return computeTotals(
    items.map((i) => ({ quantity: safe(i?.quantity) || 0.001, unitPrice: Math.trunc(safe(i?.unitPrice)), discountAmount: Math.trunc(safe(i?.discountAmount)) })),
    {
      discountAmount: Math.trunc(safe(discountAmount)),
      additionalCost: Math.trunc(safe(additionalCost)),
      shippingCost: Math.trunc(safe(shippingCost)),
      taxRateBp: Math.min(10_000, Math.round(safe(taxRatePercent) * 100)),
    },
  );
}

export function ItemsEditor({
  control,
  register,
  errors,
  mode,
  disabled,
}: {
  control: Control<DocumentFormShape>;
  register: UseFormRegister<DocumentFormShape>;
  errors: FieldErrors<DocumentFormShape>;
  mode: "quotation" | "order";
  disabled?: boolean;
}) {
  const { fields, append, remove, move } = useFieldArray({ control, name: "items" });
  const totals = useDocumentTotals(control);

  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between gap-2 space-y-0">
        <CardTitle>Item ({fields.length})</CardTitle>
        {!disabled ? (
          <div className="flex w-full max-w-xs gap-2">
            <div className="flex-1">
              <ProductPicker
                onPick={(p) =>
                  append({ ...emptyItem(), productId: p.id, name: p.name, unit: p.unit, unitPrice: p.referencePrice, specification: p.description ?? "" })
                }
              />
            </div>
          </div>
        ) : null}
      </CardHeader>
      <CardContent className="space-y-3">
        {errors.items?.root?.message || errors.items?.message ? (
          <p role="alert" className="text-sm text-destructive">
            {errors.items?.root?.message ?? errors.items?.message}
          </p>
        ) : null}
        {fields.map((field, index) => {
          const e = errors.items?.[index];
          const line = totals.lines[index];
          return (
            <div key={field.id} className="rounded-lg border bg-background p-3">
              <div className="mb-2 flex items-center justify-between gap-2">
                <span className="flex items-center gap-1 text-xs font-medium text-muted-foreground">
                  <GripVertical className="size-3.5" aria-hidden /> Item {index + 1}
                </span>
                {!disabled ? (
                  <span className="flex gap-1">
                    <Button type="button" variant="ghost" size="sm" disabled={index === 0} onClick={() => move(index, index - 1)} aria-label="Naikkan">
                      ↑
                    </Button>
                    <Button type="button" variant="ghost" size="sm" disabled={index === fields.length - 1} onClick={() => move(index, index + 1)} aria-label="Turunkan">
                      ↓
                    </Button>
                    <Button type="button" variant="ghost" size="icon-sm" onClick={() => remove(index)} aria-label={`Hapus item ${index + 1}`}>
                      <Trash2 />
                    </Button>
                  </span>
                ) : null}
              </div>
              <div className="grid gap-3 md:grid-cols-12">
                <Field label="Nama item" htmlFor={`items.${index}.name`} error={e?.name?.message} required className="md:col-span-5">
                  <Input id={`items.${index}.name`} disabled={disabled} {...register(`items.${index}.name`)} />
                </Field>
                <Field label="Kuantitas" htmlFor={`items.${index}.quantity`} error={e?.quantity?.message} required className="md:col-span-2">
                  <Controller
                    control={control}
                    name={`items.${index}.quantity`}
                    render={({ field: f }) => <QuantityInput id={`items.${index}.quantity`} disabled={disabled} value={f.value} onValueChange={(v) => f.onChange(v ?? 0)} />}
                  />
                </Field>
                <Field label="Satuan" htmlFor={`items.${index}.unit`} error={e?.unit?.message} className="md:col-span-1">
                  <Input id={`items.${index}.unit`} disabled={disabled} {...register(`items.${index}.unit`)} />
                </Field>
                <Field label="Harga satuan" htmlFor={`items.${index}.unitPrice`} error={e?.unitPrice?.message} required className="md:col-span-2">
                  <Controller
                    control={control}
                    name={`items.${index}.unitPrice`}
                    render={({ field: f }) => <MoneyInput id={`items.${index}.unitPrice`} disabled={disabled} value={f.value} onValueChange={(v) => f.onChange(v ?? 0)} />}
                  />
                </Field>
                <Field label="Diskon item" htmlFor={`items.${index}.discountAmount`} error={e?.discountAmount?.message} className="md:col-span-2">
                  <Controller
                    control={control}
                    name={`items.${index}.discountAmount`}
                    render={({ field: f }) => <MoneyInput id={`items.${index}.discountAmount`} disabled={disabled} value={f.value} onValueChange={(v) => f.onChange(v ?? 0)} />}
                  />
                </Field>
                <Field label="Spesifikasi" htmlFor={`items.${index}.specification`} error={e?.specification?.message} className="md:col-span-8">
                  <Textarea id={`items.${index}.specification`} rows={2} disabled={disabled} placeholder="Bahan, ukuran, warna, teknik cetak, finishing…" {...register(`items.${index}.specification`)} />
                </Field>
                <div className="flex flex-col justify-between gap-2 md:col-span-4">
                  {mode === "order" ? (
                    <div className="grid grid-cols-2 gap-2">
                      <Field label="Metode produksi" htmlFor={`items.${index}.productionMethod`}>
                        <NativeSelect id={`items.${index}.productionMethod`} disabled={disabled} {...register(`items.${index}.productionMethod`)}>
                          {PRODUCTION_METHODS.map((m) => (
                            <option key={m.value} value={m.value}>
                              {m.label}
                            </option>
                          ))}
                        </NativeSelect>
                      </Field>
                      <label className="flex items-end gap-2 pb-2 text-sm">
                        <Checkbox disabled={disabled} {...register(`items.${index}.requiresDesign`)} /> Perlu desain
                      </label>
                    </div>
                  ) : null}
                  <div className="rounded-md bg-muted px-3 py-2 text-right">
                    <p className="text-xs text-muted-foreground">Total item</p>
                    <p className="font-semibold tabular-nums">{formatRupiah(line?.total ?? 0)}</p>
                  </div>
                </div>
              </div>
            </div>
          );
        })}
        {!disabled ? (
          <Button type="button" variant="outline" className="w-full border-dashed" onClick={() => append(emptyItem())}>
            <Plus /> Tambah item manual
          </Button>
        ) : null}
      </CardContent>
    </Card>
  );
}

export function TotalsCard({
  control,
  errors,
  register,
  disabled,
}: {
  control: Control<DocumentFormShape>;
  errors: FieldErrors<DocumentFormShape>;
  register: UseFormRegister<DocumentFormShape>;
  disabled?: boolean;
}) {
  const totals = useDocumentTotals(control);
  return (
    <Card>
      <CardHeader>
        <CardTitle>Ringkasan harga</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <Row label="Subtotal item" value={formatRupiah(totals.subtotal)} />
        <Field label="Diskon" htmlFor="discountAmount" error={errors.discountAmount?.message}>
          <Controller control={control} name="discountAmount" render={({ field }) => <MoneyInput id="discountAmount" disabled={disabled} value={field.value} onValueChange={(v) => field.onChange(v ?? 0)} />} />
        </Field>
        <div className="grid grid-cols-2 gap-2">
          <Field label="Biaya tambahan" htmlFor="additionalCost" error={errors.additionalCost?.message}>
            <Controller control={control} name="additionalCost" render={({ field }) => <MoneyInput id="additionalCost" disabled={disabled} value={field.value} onValueChange={(v) => field.onChange(v ?? 0)} />} />
          </Field>
          <Field label="Keterangan" htmlFor="additionalCostLabel" error={errors.additionalCostLabel?.message}>
            <Input id="additionalCostLabel" disabled={disabled} placeholder="mis. Biaya desain" {...register("additionalCostLabel")} />
          </Field>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <Field label="Pajak (%)" htmlFor="taxRatePercent" error={errors.taxRatePercent?.message} hint="0 jika tidak ada">
            <Controller control={control} name="taxRatePercent" render={({ field }) => <QuantityInput id="taxRatePercent" disabled={disabled} value={field.value} onValueChange={(v) => field.onChange(v ?? 0)} />} />
          </Field>
          <Field label="Ongkos kirim" htmlFor="shippingCost" error={errors.shippingCost?.message} hint="Tidak dikenai pajak">
            <Controller control={control} name="shippingCost" render={({ field }) => <MoneyInput id="shippingCost" disabled={disabled} value={field.value} onValueChange={(v) => field.onChange(v ?? 0)} />} />
          </Field>
        </div>
        <div className="space-y-1 border-t pt-3 text-sm">
          <Row label="Dasar pajak" value={formatRupiah(totals.taxable)} />
          <Row label="Pajak" value={formatRupiah(totals.taxAmount)} />
          <div className="flex items-center justify-between pt-2 text-base font-semibold">
            <span>Grand total</span>
            <span className="tabular-nums text-primary">{formatRupiah(totals.grandTotal)}</span>
          </div>
        </div>
        {totals.errors.length > 0 ? (
          <ul role="alert" className="space-y-1 rounded-md bg-destructive/10 p-2 text-xs text-destructive">
            {totals.errors.map((er) => (
              <li key={er}>{er}</li>
            ))}
          </ul>
        ) : null}
        <p className="text-xs text-muted-foreground">Total final dihitung ulang oleh server saat disimpan.</p>
      </CardContent>
    </Card>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between text-sm">
      <span className="text-muted-foreground">{label}</span>
      <span className="tabular-nums">{value}</span>
    </div>
  );
}

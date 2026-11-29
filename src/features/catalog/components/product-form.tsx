"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ImagePlus, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Sheet } from "@/components/ui/dialog";
import { Input, NativeSelect, Textarea } from "@/components/ui/input";
import { Field } from "@/components/ui/label";
import { MoneyInput, QuantityInput } from "@/components/ui/money-input";
import { Checkbox } from "@/components/ui/switch";
import { handleResult } from "@/lib/actions/client";
import { IMAGE_TYPES, uploadPrivateFile } from "@/lib/storage-client";
import { saveProductAction } from "../actions";
import { productSchema, type ProductFormInput, type ProductValues } from "../schemas";

export function emptyProduct(categoryId: string): ProductFormInput {
  return {
    id: "", sku: "", name: "", categoryId, description: "", unit: "pcs", referencePrice: 0, referenceCost: 0, materialNotes: "",
    productionDays: null, minOrderQty: null, photoPath: "", isActive: true,
  };
}

export function ProductFormSheet({
  categories,
  initial,
  photoUrl,
  trigger,
}: {
  categories: { id: string; name: string; isActive: boolean }[];
  initial?: ProductFormInput;
  photoUrl?: string | null;
  trigger: "create" | "edit";
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [preview, setPreview] = useState<string | null>(photoUrl ?? null);
  const [uploading, setUploading] = useState(false);
  const form = useForm<ProductFormInput, unknown, ProductValues>({
    resolver: zodResolver(productSchema),
    defaultValues: initial ?? emptyProduct(categories.find((c) => c.isActive)?.id ?? ""),
  });
  const { errors, isSubmitting } = form.formState;
  const photoPath = useWatch({ control: form.control, name: "photoPath" });

  return (
    <>
      {trigger === "create" ? (
        <Button onClick={() => setOpen(true)}>
          <Plus /> Tambah produk
        </Button>
      ) : (
        <Button variant="ghost" size="icon-sm" aria-label="Edit produk" onClick={() => setOpen(true)}>
          <Pencil />
        </Button>
      )}
      <Sheet open={open} onOpenChange={setOpen} title={trigger === "create" ? "Produk baru" : "Edit produk"} description="Harga & biaya di katalog hanya referensi; nilai aktual ditentukan per quotation/pesanan.">
        <form
          className="space-y-4"
          noValidate
          onSubmit={form.handleSubmit(async () => {
            const r = await saveProductAction(form.getValues());
            if (handleResult(r, { setError: form.setError })) {
              setOpen(false);
              if (trigger === "create") form.reset(emptyProduct(form.getValues("categoryId")));
              router.refresh();
            }
          })}
        >
          <div className="flex items-center gap-3">
            <div className="flex size-20 shrink-0 items-center justify-center overflow-hidden rounded-lg border bg-muted">
              {preview ? (
                // eslint-disable-next-line @next/next/no-img-element -- signed URL from private storage
                <img src={preview} alt="Foto produk" className="size-full object-cover" />
              ) : (
                <ImagePlus className="size-6 text-muted-foreground" aria-hidden />
              )}
            </div>
            <div className="space-y-1">
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-md border px-3 py-1.5 text-sm hover:bg-muted">
                <ImagePlus className="size-4" /> {uploading ? "Mengunggah…" : "Unggah foto"}
                <input
                  type="file"
                  accept={IMAGE_TYPES.join(",")}
                  className="sr-only"
                  disabled={uploading}
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    e.target.value = "";
                    if (!file) return;
                    setUploading(true);
                    const r = await uploadPrivateFile(`products/${initial?.id || "new"}`, file, IMAGE_TYPES);
                    setUploading(false);
                    if ("error" in r) return void toast.error(r.error);
                    form.setValue("photoPath", r.path, { shouldDirty: true });
                    setPreview(URL.createObjectURL(file));
                  }}
                />
              </label>
              {photoPath ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    form.setValue("photoPath", "", { shouldDirty: true });
                    setPreview(null);
                  }}
                >
                  <Trash2 /> Hapus foto
                </Button>
              ) : (
                <p className="text-xs text-muted-foreground">JPG/PNG/WebP, maks 20 MB</p>
              )}
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-[1fr_10rem]">
            <Field label="Nama produk" htmlFor="p-name" error={errors.name?.message} required>
              <Input id="p-name" {...form.register("name")} />
            </Field>
            <Field label="SKU" htmlFor="p-sku" error={errors.sku?.message} required>
              <Input id="p-sku" className="uppercase" {...form.register("sku")} />
            </Field>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Kategori" htmlFor="p-cat" error={errors.categoryId?.message} required>
              <NativeSelect id="p-cat" {...form.register("categoryId")}>
                <option value="">— Pilih kategori —</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id} disabled={!c.isActive}>
                    {c.name}
                    {c.isActive ? "" : " (nonaktif)"}
                  </option>
                ))}
              </NativeSelect>
            </Field>
            <Field label="Satuan" htmlFor="p-unit" error={errors.unit?.message} required>
              <Input id="p-unit" placeholder="pcs, set, lusin, paket" {...form.register("unit")} />
            </Field>
          </div>
          <Field label="Deskripsi" htmlFor="p-desc" error={errors.description?.message}>
            <Textarea id="p-desc" {...form.register("description")} />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Referensi harga jual" htmlFor="p-price" error={errors.referencePrice?.message}>
              <Controller control={form.control} name="referencePrice" render={({ field }) => <MoneyInput id="p-price" value={field.value} onValueChange={(v) => field.onChange(v ?? 0)} />} />
            </Field>
            <Field label="Referensi HPP" htmlFor="p-cost" error={errors.referenceCost?.message}>
              <Controller control={form.control} name="referenceCost" render={({ field }) => <MoneyInput id="p-cost" value={field.value} onValueChange={(v) => field.onChange(v ?? 0)} />} />
            </Field>
          </div>
          <Field label="Referensi bahan" htmlFor="p-mat" error={errors.materialNotes?.message} hint="mis. Stainless 500ml, sablon 1 warna">
            <Textarea id="p-mat" rows={2} {...form.register("materialNotes")} />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Estimasi waktu produksi (hari)" htmlFor="p-days" error={errors.productionDays?.message}>
              <Controller
                control={form.control}
                name="productionDays"
                render={({ field }) => <QuantityInput id="p-days" decimals={false} value={field.value} onValueChange={(v) => field.onChange(v === null ? null : Math.trunc(v))} />}
              />
            </Field>
            <Field label="Minimal order" htmlFor="p-moq" error={errors.minOrderQty?.message}>
              <Controller control={form.control} name="minOrderQty" render={({ field }) => <QuantityInput id="p-moq" value={field.value} onValueChange={field.onChange} />} />
            </Field>
          </div>
          <label className="flex items-center gap-2 text-sm">
            <Checkbox {...form.register("isActive")} /> Produk aktif (muncul di pencarian quotation/pesanan)
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Batal
            </Button>
            <Button type="submit" loading={isSubmitting} disabled={uploading}>
              Simpan
            </Button>
          </div>
        </form>
      </Sheet>
    </>
  );
}

"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Pencil, Tags, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Field } from "@/components/ui/label";
import { QuantityInput } from "@/components/ui/money-input";
import { Checkbox } from "@/components/ui/switch";
import { ConfirmActionButton } from "@/components/forms/confirm-action-button";
import { handleResult } from "@/lib/actions/client";
import { deleteCategoryAction, saveCategoryAction } from "../actions";
import type { CategoryRow } from "../queries.server";
import { categorySchema, type CategoryFormInput, type CategoryValues } from "../schemas";

const EMPTY: CategoryFormInput = { id: "", code: "", name: "", description: "", sortOrder: 100, isActive: true };

export function CategoriesDialog({ categories, canManage }: { categories: CategoryRow[]; canManage: boolean }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const form = useForm<CategoryFormInput, unknown, CategoryValues>({ resolver: zodResolver(categorySchema), defaultValues: EMPTY });
  const { errors, isSubmitting } = form.formState;
  const editingId = useWatch({ control: form.control, name: "id" });

  return (
    <>
      <Button variant="outline" onClick={() => setOpen(true)}>
        <Tags /> Kategori
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Kategori produk</DialogTitle>
            <DialogDescription>Kategori yang masih dipakai produk tidak dapat dihapus; nonaktifkan saja.</DialogDescription>
          </DialogHeader>
          <ul className="divide-y rounded-lg border">
            {categories.map((c) => (
              <li key={c.id} className="flex items-center justify-between gap-2 px-3 py-2 text-sm">
                <span className="min-w-0">
                  <span className="font-medium">{c.name}</span> {c.is_active ? null : <Badge variant="secondary">Nonaktif</Badge>}
                  <span className="block text-xs text-muted-foreground">
                    {c.code} · {c.productCount} produk
                  </span>
                </span>
                {canManage ? (
                  <span className="flex gap-1">
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      aria-label={`Edit ${c.name}`}
                      onClick={() =>
                        form.reset({ id: c.id, code: c.code, name: c.name, description: c.description ?? "", sortOrder: c.sort_order, isActive: c.is_active })
                      }
                    >
                      <Pencil />
                    </Button>
                    <ConfirmActionButton
                      variant="ghost"
                      size="icon-sm"
                      aria-label={`Hapus ${c.name}`}
                      disabled={c.productCount > 0}
                      title={`Hapus kategori ${c.name}?`}
                      destructive
                      confirmLabel="Hapus"
                      action={() => deleteCategoryAction(c.id)}
                    >
                      <Trash2 />
                    </ConfirmActionButton>
                  </span>
                ) : null}
              </li>
            ))}
          </ul>
          {canManage ? (
            <form
              className="space-y-3 rounded-lg border p-3"
              noValidate
              onSubmit={form.handleSubmit(async () => {
                const r = await saveCategoryAction(form.getValues());
                handleResult(r, { setError: form.setError });
                if (r.ok) {
                  form.reset(EMPTY);
                  router.refresh();
                }
              })}
            >
              <p className="text-sm font-medium">{editingId ? "Edit kategori" : "Kategori baru"}</p>
              <div className="grid gap-3 sm:grid-cols-[1fr_10rem_6rem]">
                <Field label="Nama" htmlFor="cat-name" error={errors.name?.message} required>
                  <Input id="cat-name" {...form.register("name")} />
                </Field>
                <Field label="Kode" htmlFor="cat-code" error={errors.code?.message} required>
                  <Input id="cat-code" placeholder="souvenir" {...form.register("code")} />
                </Field>
                <Field label="Urutan" htmlFor="cat-sort" error={errors.sortOrder?.message}>
                  <Controller control={form.control} name="sortOrder" render={({ field }) => <QuantityInput id="cat-sort" decimals={false} value={field.value} onValueChange={(v) => field.onChange(Math.trunc(v ?? 0))} />} />
                </Field>
              </div>
              <Field label="Deskripsi" htmlFor="cat-desc" error={errors.description?.message}>
                <Input id="cat-desc" {...form.register("description")} />
              </Field>
              <div className="flex items-center justify-between">
                <label className="flex items-center gap-2 text-sm">
                  <Checkbox {...form.register("isActive")} /> Aktif
                </label>
                <div className="flex gap-2">
                  {editingId ? (
                    <Button type="button" variant="ghost" onClick={() => form.reset(EMPTY)}>
                      Batal edit
                    </Button>
                  ) : null}
                  <Button type="submit" loading={isSubmitting}>
                    Simpan kategori
                  </Button>
                </div>
              </div>
            </form>
          ) : null}
        </DialogContent>
      </Dialog>
    </>
  );
}

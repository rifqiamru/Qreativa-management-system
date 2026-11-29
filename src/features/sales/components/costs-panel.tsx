"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Sheet } from "@/components/ui/dialog";
import { Input, NativeSelect, Textarea } from "@/components/ui/input";
import { Field } from "@/components/ui/label";
import { MoneyInput, QuantityInput } from "@/components/ui/money-input";
import { EmptyState } from "@/components/ui/states";
import { Stat } from "@/components/ui/stat";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ConfirmActionButton } from "@/components/forms/confirm-action-button";
import { handleResult } from "@/lib/actions/client";
import { formatDate, todayInTz } from "@/lib/utils/dates";
import { formatQty, formatRupiah } from "@/lib/utils/money";
import type { Tables } from "@/types/database";
import { deleteCostAction, saveCostAction } from "../actions";
import { COST_CATEGORIES, type CostKind } from "../constants";
import { costSchema, type CostFormInput, type CostValues } from "../schemas";

type Cost = Tables<"order_costs">;

function margin(profit: number, revenue: number) {
  if (revenue <= 0) return "—";
  return `${((profit / revenue) * 100).toLocaleString("id-ID", { maximumFractionDigits: 1 })}%`;
}

export function CostsPanel({
  orderId,
  costs,
  financials,
  items,
  canManage,
  locked,
}: {
  orderId: string;
  costs: Cost[];
  financials: { net_revenue: number | null; estimated_cost: number | null; actual_cost: number | null; estimated_profit: number | null; actual_profit: number | null } | null;
  items: { id: string; name: string }[];
  canManage: boolean;
  locked: boolean;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const empty = (kind: CostKind): CostFormInput => ({
    id: "", orderId, orderItemId: "", kind, category: "material", description: "", quantity: 1, unitCost: 0, incurredOn: todayInTz(), notes: "",
  });
  const form = useForm<CostFormInput, unknown, CostValues>({ resolver: zodResolver(costSchema), defaultValues: empty("estimate") });
  const { errors, isSubmitting } = form.formState;
  const revenue = financials?.net_revenue ?? 0;

  function openWith(values: CostFormInput) {
    form.reset(values);
    setOpen(true);
  }

  const groups: { kind: CostKind; title: string; rows: Cost[] }[] = [
    { kind: "estimate", title: "Estimasi HPP", rows: costs.filter((c) => c.kind === "estimate") },
    { kind: "actual", title: "Biaya aktual", rows: costs.filter((c) => c.kind === "actual") },
  ];

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <Stat label="Pendapatan bersih" value={formatRupiah(revenue)} hint="Grand total − pajak" />
        <Stat label="Estimasi HPP" value={formatRupiah(financials?.estimated_cost ?? 0)} />
        <Stat label="Estimasi laba" value={formatRupiah(financials?.estimated_profit ?? 0)} hint={`Margin ${margin(financials?.estimated_profit ?? 0, revenue)}`} tone="teal" />
        <Stat label="HPP aktual" value={formatRupiah(financials?.actual_cost ?? 0)} />
        <Stat label="Laba aktual" value={formatRupiah(financials?.actual_profit ?? 0)} hint={`Margin ${margin(financials?.actual_profit ?? 0, revenue)}`} tone={(financials?.actual_profit ?? 0) < 0 ? "danger" : "brand"} />
      </div>
      {groups.map((g) => (
        <Card key={g.kind} className="overflow-hidden">
          <CardHeader className="flex-row items-center justify-between space-y-0">
            <CardTitle>{g.title}</CardTitle>
            {canManage && !locked ? (
              <Button size="sm" variant="outline" onClick={() => openWith(empty(g.kind))}>
                <Plus /> Tambah
              </Button>
            ) : null}
          </CardHeader>
          {g.rows.length === 0 ? (
            <CardContent>
              <EmptyState
                className="py-6"
                title={g.kind === "estimate" ? "Belum ada estimasi biaya" : "Belum ada biaya aktual"}
                description={g.kind === "estimate" ? "Rincikan bahan, vendor, tenaga kerja, kemasan, dan transport." : "Catat biaya yang benar-benar terpakai untuk pesanan ini."}
              />
            </CardContent>
          ) : (
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead>Keterangan</TableHead>
                  <TableHead>Kategori</TableHead>
                  <TableHead className="text-right">Qty × biaya</TableHead>
                  <TableHead className="text-right">Jumlah</TableHead>
                  <TableHead>Tanggal</TableHead>
                  {canManage && !locked ? <TableHead className="w-20" /> : null}
                </TableRow>
              </TableHeader>
              <TableBody>
                {g.rows.map((c) => (
                  <TableRow key={c.id}>
                    <TableCell>
                      <p>{c.description}</p>
                      {c.order_item_id ? <p className="text-xs text-muted-foreground">{items.find((i) => i.id === c.order_item_id)?.name}</p> : null}
                    </TableCell>
                    <TableCell>
                      <Badge variant="secondary">{COST_CATEGORIES.find((x) => x.value === c.category)?.label}</Badge>
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-right tabular-nums">
                      {formatQty(c.quantity)} × {formatRupiah(c.unit_cost)}
                    </TableCell>
                    <TableCell className="text-right font-medium tabular-nums">{formatRupiah(c.amount)}</TableCell>
                    <TableCell>{formatDate(c.incurred_on)}</TableCell>
                    {canManage && !locked ? (
                      <TableCell>
                        <span className="flex justify-end gap-1">
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            aria-label="Edit biaya"
                            onClick={() =>
                              openWith({
                                id: c.id, orderId, orderItemId: c.order_item_id ?? "", kind: c.kind, category: c.category, description: c.description,
                                quantity: c.quantity, unitCost: c.unit_cost, incurredOn: c.incurred_on, notes: c.notes ?? "",
                              })
                            }
                          >
                            <Pencil />
                          </Button>
                          <ConfirmActionButton variant="ghost" size="icon-sm" aria-label="Hapus biaya" title="Hapus baris biaya ini?" destructive confirmLabel="Hapus" action={() => deleteCostAction(c.id, orderId)}>
                            <Trash2 />
                          </ConfirmActionButton>
                        </span>
                      </TableCell>
                    ) : null}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </Card>
      ))}
      <Sheet open={open} onOpenChange={setOpen} title={form.getValues("kind") === "estimate" ? "Estimasi biaya" : "Biaya aktual"}>
        <form
          className="space-y-4"
          noValidate
          onSubmit={form.handleSubmit(async () => {
            const r = await saveCostAction(form.getValues());
            handleResult(r, { setError: form.setError });
            if (r.ok) {
              setOpen(false);
              router.refresh();
            }
          })}
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Jenis" htmlFor="cost-kind">
              <NativeSelect id="cost-kind" {...form.register("kind")}>
                <option value="estimate">Estimasi</option>
                <option value="actual">Aktual</option>
              </NativeSelect>
            </Field>
            <Field label="Kategori" htmlFor="cost-cat">
              <NativeSelect id="cost-cat" {...form.register("category")}>
                {COST_CATEGORIES.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </NativeSelect>
            </Field>
          </div>
          <Field label="Keterangan" htmlFor="cost-desc" error={errors.description?.message} required>
            <Input id="cost-desc" placeholder="mis. Kain cotton combed 30s" {...form.register("description")} />
          </Field>
          <Field label="Untuk item (opsional)" htmlFor="cost-item">
            <NativeSelect id="cost-item" {...form.register("orderItemId")}>
              <option value="">— Seluruh pesanan —</option>
              {items.map((i) => (
                <option key={i.id} value={i.id}>
                  {i.name}
                </option>
              ))}
            </NativeSelect>
          </Field>
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Kuantitas" htmlFor="cost-qty" error={errors.quantity?.message} required>
              <Controller control={form.control} name="quantity" render={({ field }) => <QuantityInput id="cost-qty" value={field.value} onValueChange={(v) => field.onChange(v ?? 0)} />} />
            </Field>
            <Field label="Biaya satuan" htmlFor="cost-unit" error={errors.unitCost?.message} required className="sm:col-span-2">
              <Controller control={form.control} name="unitCost" render={({ field }) => <MoneyInput id="cost-unit" value={field.value} onValueChange={(v) => field.onChange(v ?? 0)} />} />
            </Field>
          </div>
          <Field label="Tanggal" htmlFor="cost-date" error={errors.incurredOn?.message} required>
            <Input id="cost-date" type="date" {...form.register("incurredOn")} />
          </Field>
          <Field label="Catatan" htmlFor="cost-notes" error={errors.notes?.message}>
            <Textarea id="cost-notes" {...form.register("notes")} />
          </Field>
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

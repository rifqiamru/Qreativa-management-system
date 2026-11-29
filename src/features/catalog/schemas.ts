import { z } from "zod";
import { optText, optUuid, quantity, reqText, rupiah } from "@/lib/validation";

export const categorySchema = z.object({
  id: optUuid,
  code: z.string().trim().toLowerCase().regex(/^[a-z][a-z0-9_]{1,39}$/, "Kode: huruf kecil/angka/underscore, 2-40 karakter"),
  name: reqText("Nama kategori", 2, 80),
  description: optText(500),
  sortOrder: z.number().int().min(0).max(9999),
  isActive: z.boolean(),
});
export type CategoryFormInput = z.input<typeof categorySchema>;
export type CategoryValues = z.output<typeof categorySchema>;

export const productSchema = z.object({
  id: optUuid,
  sku: z.string().trim().regex(/^[A-Za-z0-9][A-Za-z0-9._/-]{1,39}$/, "SKU 2-40 karakter: huruf, angka, . _ / -"),
  name: reqText("Nama produk", 2, 200),
  categoryId: z.uuid("Pilih kategori"),
  description: optText(4000),
  unit: reqText("Satuan", 1, 20),
  referencePrice: rupiah("Referensi harga"),
  referenceCost: rupiah("Referensi biaya"),
  materialNotes: optText(2000),
  productionDays: z.number().int().min(0).max(365).nullable(),
  minOrderQty: quantity.nullable(),
  photoPath: z
    .string()
    .trim()
    .refine((v) => v === "" || /^products\/[A-Za-z0-9._/-]+$/.test(v), "Path foto tidak valid")
    .transform((v) => (v === "" ? null : v)),
  isActive: z.boolean(),
});
export type ProductFormInput = z.input<typeof productSchema>;
export type ProductValues = z.output<typeof productSchema>;

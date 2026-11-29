import type { Tables } from "@/types/database";
import type { ItemFormInput } from "./schemas";

type ItemRow = Pick<Tables<"order_items">, "id" | "product_id" | "name" | "specification" | "quantity" | "unit" | "unit_price" | "discount_amount"> &
  Partial<Pick<Tables<"order_items">, "production_method" | "requires_design" | "notes">>;

export function itemRowToForm(i: ItemRow, keepId = true): ItemFormInput {
  return {
    id: keepId ? i.id : "",
    productId: i.product_id ?? "",
    name: i.name,
    specification: i.specification ?? "",
    quantity: i.quantity,
    unit: i.unit,
    unitPrice: i.unit_price,
    discountAmount: i.discount_amount,
    productionMethod: i.production_method ?? "internal",
    requiresDesign: i.requires_design ?? true,
    notes: i.notes ?? "",
  };
}

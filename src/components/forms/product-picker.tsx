"use client";
import { formatRupiah } from "@/lib/utils/money";
import { searchProductsAction, type ProductOption } from "@/features/shared/actions";
import { AsyncCombobox } from "./async-combobox";

/** Picks a catalog product as a REFERENCE; prices remain editable per document. */
export function ProductPicker({ onPick, id }: { onPick: (p: ProductOption) => void; id?: string }) {
  return (
    <AsyncCombobox<ProductOption>
      id={id}
      value={null}
      clearable={false}
      onChange={(p) => {
        if (p) onPick(p);
      }}
      search={searchProductsAction}
      getId={(p) => p.id}
      getLabel={(p) => p.name}
      placeholder="Ambil dari katalog…"
      renderItem={(p) => (
        <span className="flex items-center justify-between gap-3">
          <span className="min-w-0">
            <span className="block truncate font-medium">{p.name}</span>
            <span className="block text-xs text-muted-foreground">
              {p.sku}
              {p.categoryName ? ` · ${p.categoryName}` : ""}
            </span>
          </span>
          <span className="shrink-0 text-xs tabular-nums text-muted-foreground">
            {formatRupiah(p.referencePrice)}/{p.unit}
          </span>
        </span>
      )}
    />
  );
}

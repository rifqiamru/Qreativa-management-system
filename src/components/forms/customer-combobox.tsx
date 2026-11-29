"use client";
import { searchCustomersAction, type CustomerOption } from "@/features/shared/actions";
import { AsyncCombobox } from "./async-combobox";

export function CustomerCombobox(props: {
  value: { id: string; label: string } | null;
  onChange: (c: CustomerOption | null) => void;
  invalid?: boolean;
  disabled?: boolean;
  id?: string;
}) {
  return (
    <AsyncCombobox<CustomerOption>
      {...props}
      search={searchCustomersAction}
      getId={(c) => c.id}
      getLabel={(c) => c.name}
      placeholder="Cari pelanggan (nama, nomor, WA)…"
      renderItem={(c) => (
        <span className="block">
          <span className="block font-medium">{c.name}</span>
          <span className="block text-xs text-muted-foreground">
            {c.number}
            {c.companyName && c.companyName !== c.name ? ` · ${c.companyName}` : ""}
            {c.whatsapp ? ` · ${c.whatsapp}` : ""}
          </span>
        </span>
      )}
    />
  );
}

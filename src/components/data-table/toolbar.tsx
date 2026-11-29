"use client";
import { useEffect, useRef, useState } from "react";
import { Search, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, NativeSelect } from "@/components/ui/input";
import { useUrlState } from "./use-url-state";

export function TableToolbar({ children }: { children: React.ReactNode }) {
  return <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">{children}</div>;
}

/** Debounced search box bound to the `q` URL param. */
export function SearchInput({ placeholder = "Cari…" }: { placeholder?: string }) {
  const { params, setParams } = useUrlState();
  const urlValue = params.get("q") ?? "";
  const [value, setValue] = useState(urlValue);
  const lastSent = useRef(urlValue);

  useEffect(() => {
    if (value === lastSent.current) return;
    const timer = window.setTimeout(() => {
      lastSent.current = value;
      setParams({ q: value.trim() || null });
    }, 350);
    return () => window.clearTimeout(timer);
  }, [value, setParams]);

  return (
    <div className="relative w-full sm:w-72">
      <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
      <Input value={value} onChange={(e) => setValue(e.target.value)} placeholder={placeholder} className="pl-9 pr-8" aria-label="Cari" maxLength={100} />
      {value ? (
        <button
          type="button"
          className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-muted-foreground hover:bg-muted"
          onClick={() => setValue("")}
          aria-label="Hapus pencarian"
        >
          <X className="size-3.5" />
        </button>
      ) : null}
    </div>
  );
}

/** A select bound to one URL param. Empty value removes the filter. */
export function FilterSelect({ param, label, options }: { param: string; label: string; options: readonly { value: string; label: string }[] }) {
  const { params, setParams } = useUrlState();
  return (
    <NativeSelect aria-label={label} className="w-full sm:w-48" value={params.get(param) ?? ""} onChange={(e) => setParams({ [param]: e.target.value || null })}>
      <option value="">{label}: semua</option>
      {options.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </NativeSelect>
  );
}

/** From/to date filter bound to two URL params. */
export function DateRangeFilter({ fromParam = "from", toParam = "to", label = "Tanggal" }: { fromParam?: string; toParam?: string; label?: string }) {
  const { params, setParams } = useUrlState();
  return (
    <div className="flex items-center gap-1.5" role="group" aria-label={label}>
      <Input type="date" aria-label={`${label} dari`} className="w-full sm:w-40" value={params.get(fromParam) ?? ""} onChange={(e) => setParams({ [fromParam]: e.target.value || null })} />
      <span className="text-muted-foreground">–</span>
      <Input type="date" aria-label={`${label} sampai`} className="w-full sm:w-40" value={params.get(toParam) ?? ""} onChange={(e) => setParams({ [toParam]: e.target.value || null })} />
    </div>
  );
}

export function ResetFilters({ params: keys }: { params: string[] }) {
  const { params, setParams } = useUrlState();
  const active = keys.some((k) => params.get(k));
  if (!active) return null;
  return (
    <Button variant="ghost" size="sm" onClick={() => setParams(Object.fromEntries(keys.map((k) => [k, null])))}>
      <X /> Reset filter
    </Button>
  );
}

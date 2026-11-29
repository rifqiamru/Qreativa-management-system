"use client";
import { useEffect, useId, useRef, useState } from "react";
import { ChevronsUpDown, Loader2, Search, X } from "lucide-react";
import { cn } from "@/lib/utils/cn";
import type { ActionResult } from "@/lib/actions/result";

interface AsyncComboboxProps<T> {
  value: { id: string; label: string } | null;
  onChange: (item: T | null) => void;
  search: (q: string) => Promise<ActionResult<T[]>>;
  getId: (item: T) => string;
  getLabel: (item: T) => string;
  renderItem?: (item: T) => React.ReactNode;
  placeholder?: string;
  invalid?: boolean;
  disabled?: boolean;
  id?: string;
  clearable?: boolean;
}

/** Search-as-you-type picker backed by a Server Action (results respect RLS). */
export function AsyncCombobox<T>({ value, onChange, search, getId, getLabel, renderItem, placeholder = "Cari…", invalid, disabled, id, clearable = true }: AsyncComboboxProps<T>) {
  const listId = useId();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [items, setItems] = useState<T[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [active, setActive] = useState(0);
  const boxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      setLoading(true);
      const result = await search(q);
      if (cancelled) return;
      setLoading(false);
      if (result.ok) {
        setItems(result.data);
        setError(null);
        setActive(0);
      } else setError(result.error);
    }, 250);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [q, open, search]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [open]);

  function choose(item: T) {
    onChange(item);
    setOpen(false);
    setQ("");
  }

  return (
    <div className="relative" ref={boxRef}>
      {open ? (
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <input
            id={id}
            autoFocus
            role="combobox"
            aria-expanded="true"
            aria-controls={listId}
            aria-autocomplete="list"
            className="flex h-10 w-full rounded-md border border-ring bg-background py-2 pl-9 pr-8 text-sm shadow-xs outline-none ring-2 ring-ring/30"
            placeholder={placeholder}
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown") {
                e.preventDefault();
                setActive((a) => Math.min(a + 1, items.length - 1));
              } else if (e.key === "ArrowUp") {
                e.preventDefault();
                setActive((a) => Math.max(a - 1, 0));
              } else if (e.key === "Enter") {
                e.preventDefault();
                const item = items[active];
                if (item) choose(item);
              } else if (e.key === "Escape") setOpen(false);
            }}
          />
          {loading ? <Loader2 className="absolute right-3 top-1/2 size-4 -translate-y-1/2 animate-spin text-muted-foreground" aria-hidden /> : null}
          <ul id={listId} role="listbox" className="absolute z-50 mt-1 max-h-72 w-full overflow-y-auto rounded-lg border bg-popover p-1 shadow-lg">
            {error ? <li className="px-3 py-2 text-sm text-destructive">{error}</li> : null}
            {!error && !loading && items.length === 0 ? <li className="px-3 py-2 text-sm text-muted-foreground">Tidak ditemukan</li> : null}
            {items.map((item, index) => (
              <li
                key={getId(item)}
                role="option"
                aria-selected={index === active}
                className={cn("cursor-pointer rounded-md px-3 py-2 text-sm", index === active ? "bg-muted" : "hover:bg-muted")}
                onMouseEnter={() => setActive(index)}
                onMouseDown={(e) => {
                  e.preventDefault();
                  choose(item);
                }}
              >
                {renderItem ? renderItem(item) : getLabel(item)}
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <button
          id={id}
          type="button"
          disabled={disabled}
          onClick={() => setOpen(true)}
          className={cn(
            "flex h-10 w-full items-center justify-between gap-2 rounded-md border border-input bg-background px-3 text-left text-sm shadow-xs disabled:opacity-50",
            invalid && "border-destructive",
          )}
        >
          <span className={cn("truncate", !value && "text-muted-foreground")}>{value?.label ?? placeholder}</span>
          <span className="flex items-center gap-1">
            {value && clearable && !disabled ? (
              <span
                role="button"
                tabIndex={0}
                aria-label="Hapus pilihan"
                className="rounded p-0.5 hover:bg-muted"
                onClick={(e) => {
                  e.stopPropagation();
                  onChange(null);
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.stopPropagation();
                    onChange(null);
                  }
                }}
              >
                <X className="size-3.5" />
              </span>
            ) : null}
            <ChevronsUpDown className="size-4 text-muted-foreground" aria-hidden />
          </span>
        </button>
      )}
    </div>
  );
}

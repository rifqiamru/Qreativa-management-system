"use client";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useUrlState } from "@/components/data-table/use-url-state";
import { cn } from "@/lib/utils/cn";
import { PERIOD_PRESETS, type PeriodPreset } from "../types";

export function PeriodFilter({ preset, from, to }: { preset: PeriodPreset | null; from: string; to: string }) {
  const { setParams, pending } = useUrlState();
  const [custom, setCustom] = useState({ from, to });
  return (
    <div className={cn("flex flex-wrap items-center gap-2", pending && "opacity-60")} role="group" aria-label="Periode dashboard">
      <div className="flex flex-wrap gap-1 rounded-lg bg-muted p-1">
        {PERIOD_PRESETS.map((p) => (
          <button
            key={p.value}
            type="button"
            aria-pressed={preset === p.value}
            onClick={() => setParams({ period: p.value, from: null, to: null })}
            className={cn("rounded-md px-3 py-1.5 text-sm font-medium", preset === p.value ? "bg-card shadow-sm" : "text-muted-foreground hover:text-foreground")}
          >
            {p.label}
          </button>
        ))}
      </div>
      <div className="flex items-center gap-1">
        <Input type="date" aria-label="Dari tanggal" className="h-9 w-36" value={custom.from} max={custom.to} onChange={(e) => setCustom((c) => ({ ...c, from: e.target.value }))} />
        <span className="text-muted-foreground">–</span>
        <Input type="date" aria-label="Sampai tanggal" className="h-9 w-36" value={custom.to} min={custom.from} onChange={(e) => setCustom((c) => ({ ...c, to: e.target.value }))} />
        <Button size="sm" variant={preset === null ? "default" : "outline"} disabled={!custom.from || !custom.to || custom.from > custom.to} onClick={() => setParams({ period: null, from: custom.from, to: custom.to })}>
          Terapkan
        </Button>
      </div>
    </div>
  );
}

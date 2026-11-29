import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils/cn";
import { Card } from "./card";

export function Stat({ label, value, hint, icon: Icon, tone = "default", className }: { label: string; value: React.ReactNode; hint?: React.ReactNode; icon?: LucideIcon; tone?: "default" | "brand" | "teal" | "warning" | "danger"; className?: string }) {
  return (
    <Card className={cn("p-4", className)}>
      <div className="flex items-start justify-between gap-2">
        <p className="text-xs font-medium text-muted-foreground">{label}</p>
        {Icon ? (
          <span
            className={cn(
              "rounded-md p-1.5",
              tone === "brand" && "bg-brand/12 text-brand",
              tone === "teal" && "bg-teal/12 text-teal",
              tone === "warning" && "bg-warning/15 text-warning-foreground",
              tone === "danger" && "bg-destructive/12 text-destructive",
              tone === "default" && "bg-muted text-muted-foreground",
            )}
          >
            <Icon className="size-4" aria-hidden />
          </span>
        ) : null}
      </div>
      <p className="mt-1 text-xl font-semibold tabular-nums tracking-tight">{value}</p>
      {hint ? <p className="mt-0.5 text-xs text-muted-foreground">{hint}</p> : null}
    </Card>
  );
}

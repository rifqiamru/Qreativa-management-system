import { cn } from "@/lib/utils/cn";

/** Qreativa mark: a "Q" ring in brand orange with a teal tail. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 40" className={cn("size-8", className)} aria-hidden>
      <rect width="40" height="40" rx="10" fill="var(--color-brand)" />
      <circle cx="19" cy="19" r="9" fill="none" stroke="#FFF4E3" strokeWidth="4.5" />
      <path d="M23.5 23.5 L30 30" stroke="#2E8077" strokeWidth="5" strokeLinecap="round" />
    </svg>
  );
}

export function Logo({ subtitle, className }: { subtitle?: string; className?: string }) {
  return (
    <div className={cn("flex items-center gap-2.5", className)}>
      <LogoMark />
      <div className="min-w-0 leading-tight">
        <p className="text-sm font-bold tracking-tight">Qreativa</p>
        <p className="truncate text-[11px] text-muted-foreground">{subtitle ?? "Management System"}</p>
      </div>
    </div>
  );
}

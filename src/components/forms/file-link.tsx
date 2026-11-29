"use client";
import { useState } from "react";
import { ExternalLink, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils/cn";
import { getFileUrlAction } from "@/features/shared/actions";

/** Opens a private file through a short-lived signed URL. */
export function FileLink({ path, children, className }: { path: string; children: React.ReactNode; className?: string }) {
  const [busy, setBusy] = useState(false);
  return (
    <button
      type="button"
      className={cn("inline-flex items-center gap-1 text-primary hover:underline disabled:opacity-60", className)}
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        const win = window.open("", "_blank");
        if (win) win.opener = null;
        const result = await getFileUrlAction(path);
        setBusy(false);
        if (result.ok) {
          if (win) win.location.href = result.data;
          else window.location.href = result.data;
        } else {
          win?.close();
          toast.error(result.error);
        }
      }}
    >
      {busy ? <Loader2 className="size-3.5 animate-spin" /> : <ExternalLink className="size-3.5" />}
      {children}
    </button>
  );
}

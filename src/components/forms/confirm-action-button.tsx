"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button, type ButtonProps } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { handleResult } from "@/lib/actions/client";
import type { ActionResult } from "@/lib/actions/result";

interface Props<T> extends Omit<ButtonProps, "onClick"> {
  title: string;
  description?: React.ReactNode;
  confirmLabel?: string;
  destructive?: boolean;
  reason?: { label: string; required?: boolean; placeholder?: string };
  action: (reason: string) => Promise<ActionResult<T>>;
  onDone?: (data: T) => void;
}

/** A button that asks for confirmation (and optionally a reason) before running a Server Action. */
export function ConfirmActionButton<T>({ title, description, confirmLabel, destructive, reason, action, onDone, children, ...button }: Props<T>) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button {...button} onClick={() => setOpen(true)}>
        {children}
      </Button>
      <ConfirmDialog
        open={open}
        onOpenChange={setOpen}
        title={title}
        description={description}
        confirmLabel={confirmLabel}
        destructive={destructive}
        reason={reason}
        onConfirm={async (text) => {
          const result = await action(text);
          const data = handleResult(result);
          if (!result.ok) return false;
          if (onDone) onDone(data as T);
          else router.refresh();
          return true;
        }}
      />
    </>
  );
}

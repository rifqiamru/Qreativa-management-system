"use client";
import { useState } from "react";
import { Button } from "./button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "./dialog";
import { Textarea } from "./input";
import { Field } from "./label";

interface ConfirmDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: React.ReactNode;
  confirmLabel?: string;
  destructive?: boolean;
  /** Ask for a note/reason before confirming. */
  reason?: { label: string; required?: boolean; placeholder?: string };
  onConfirm: (reason: string) => Promise<boolean | void> | boolean | void;
}

/** Confirmation for important actions, optionally collecting a reason. */
export function ConfirmDialog({ open, onOpenChange, title, description, confirmLabel = "Ya, lanjutkan", destructive, reason, onConfirm }: ConfirmDialogProps) {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleConfirm() {
    if (reason?.required && text.trim().length < 3) {
      setError(`${reason.label} wajib diisi (minimal 3 karakter)`);
      return;
    }
    setBusy(true);
    try {
      const result = await onConfirm(text.trim());
      if (result !== false) {
        setText("");
        setError(null);
        onOpenChange(false);
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!busy) {
          if (!next) {
            setText("");
            setError(null);
          }
          onOpenChange(next);
        }
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          {description ? <DialogDescription asChild><div>{description}</div></DialogDescription> : <DialogDescription className="sr-only">{title}</DialogDescription>}
        </DialogHeader>
        {reason ? (
          <Field label={reason.label} htmlFor="confirm-reason" required={reason.required} error={error ?? undefined}>
            <Textarea id="confirm-reason" value={text} onChange={(e) => setText(e.target.value)} placeholder={reason.placeholder} maxLength={1000} />
          </Field>
        ) : null}
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={busy}>
            Batal
          </Button>
          <Button variant={destructive ? "destructive" : "default"} onClick={() => void handleConfirm()} loading={busy}>
            {confirmLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

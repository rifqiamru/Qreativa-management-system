"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowRightLeft, UserCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { NativeSelect, Textarea } from "@/components/ui/input";
import { Field } from "@/components/ui/label";
import { CustomerCombobox } from "@/components/forms/customer-combobox";
import { handleResult } from "@/lib/actions/client";
import { changeLeadStageAction, convertLeadAction } from "../actions";
import { LEAD_STAGES, type LeadStage } from "../constants";

export function LeadStageButton({ leadId, stage }: { leadId: string; stage: LeadStage }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [next, setNext] = useState<LeadStage>(stage);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <>
      <Button variant="outline" onClick={() => setOpen(true)}>
        <ArrowRightLeft /> Ubah tahap
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Ubah tahap prospek</DialogTitle>
            <DialogDescription>New → Contacted → Qualified → Quotation → Won / Lost. Perubahan dicatat di riwayat.</DialogDescription>
          </DialogHeader>
          <Field label="Tahap baru" htmlFor="stage">
            <NativeSelect id="stage" value={next} onChange={(e) => setNext(e.target.value as LeadStage)}>
              {LEAD_STAGES.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </NativeSelect>
          </Field>
          {next === "lost" ? (
            <Field label="Alasan kalah" htmlFor="lost" required>
              <Textarea id="lost" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="mis. harga, waktu, memilih vendor lain" />
            </Field>
          ) : null}
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>
              Batal
            </Button>
            <Button
              loading={busy}
              disabled={next === stage}
              onClick={async () => {
                setBusy(true);
                const r = await changeLeadStageAction({ id: leadId, stage: next, lostReason: reason });
                setBusy(false);
                handleResult(r);
                if (r.ok) {
                  setOpen(false);
                  router.refresh();
                }
              }}
            >
              Simpan
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

export function ConvertLeadButton({ leadId }: { leadId: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<"new" | "existing">("new");
  const [customer, setCustomer] = useState<{ id: string; label: string } | null>(null);
  const [busy, setBusy] = useState(false);
  return (
    <>
      <Button onClick={() => setOpen(true)}>
        <UserCheck /> Jadikan pelanggan
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Konversi prospek</DialogTitle>
            <DialogDescription>Buat pelanggan baru dari data prospek, atau hubungkan ke pelanggan yang sudah ada.</DialogDescription>
          </DialogHeader>
          <div className="flex gap-2">
            <Button variant={mode === "new" ? "default" : "outline"} size="sm" onClick={() => setMode("new")}>
              Pelanggan baru
            </Button>
            <Button variant={mode === "existing" ? "default" : "outline"} size="sm" onClick={() => setMode("existing")}>
              Pelanggan yang sudah ada
            </Button>
          </div>
          {mode === "existing" ? (
            <Field label="Pilih pelanggan" htmlFor="conv-customer" required>
              <CustomerCombobox id="conv-customer" value={customer} onChange={(c) => setCustomer(c ? { id: c.id, label: c.name } : null)} />
            </Field>
          ) : null}
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>
              Batal
            </Button>
            <Button
              loading={busy}
              disabled={mode === "existing" && !customer}
              onClick={async () => {
                setBusy(true);
                const r = await convertLeadAction({ leadId, customerId: mode === "existing" ? (customer?.id ?? "") : "" });
                setBusy(false);
                const data = handleResult(r);
                if (data) {
                  setOpen(false);
                  router.push(`/customers/${data.customerId}`);
                }
              }}
            >
              Konversi
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

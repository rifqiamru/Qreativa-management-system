"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { CheckCircle2, FilePen, Printer, Send, ShoppingCart, Trash2, Undo2, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Field } from "@/components/ui/label";
import { ConfirmActionButton } from "@/components/forms/confirm-action-button";
import { useSession } from "@/components/layout/session-context";
import { handleResult } from "@/lib/actions/client";
import { addDays, todayInTz } from "@/lib/utils/dates";
import { convertQuotationAction, deleteQuotationAction, setQuotationStatusAction } from "../actions";
import type { QuotationStatus } from "../constants";

function ConvertDialog({ quotationId, productionDays }: { quotationId: string; productionDays: number }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const today = todayInTz();
  const [orderDate, setOrderDate] = useState(today);
  const [deadline, setDeadline] = useState(addDays(today, Math.max(productionDays, 7)));
  const [busy, setBusy] = useState(false);
  return (
    <>
      <Button onClick={() => setOpen(true)}>
        <ShoppingCart /> Jadikan pesanan
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Konversi ke pesanan</DialogTitle>
            <DialogDescription>Semua item, harga, diskon, dan biaya disalin. Pesanan baru berstatus &quot;Menunggu DP&quot;.</DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Tanggal pesanan" htmlFor="cv-date" required>
              <Input id="cv-date" type="date" value={orderDate} onChange={(e) => setOrderDate(e.target.value)} />
            </Field>
            <Field label="Deadline" htmlFor="cv-deadline">
              <Input id="cv-deadline" type="date" value={deadline} min={orderDate} onChange={(e) => setDeadline(e.target.value)} />
            </Field>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>
              Batal
            </Button>
            <Button
              loading={busy}
              onClick={async () => {
                setBusy(true);
                const data = handleResult(await convertQuotationAction({ quotationId, orderDate, deadline }));
                setBusy(false);
                if (data) router.push(`/orders/${data.orderId}`);
              }}
            >
              Buat pesanan
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

export function QuotationActions({
  id,
  status,
  expired,
  orderId,
  productionDays,
}: {
  id: string;
  status: QuotationStatus;
  expired: boolean;
  orderId: string | null;
  productionDays: number;
}) {
  const router = useRouter();
  const { can } = useSession();
  const editable = status === "draft" || status === "sent";
  const setStatus = (s: "draft" | "sent" | "approved" | "rejected") => (note: string) => setQuotationStatusAction({ quotationId: id, status: s, note });

  return (
    <>
      <Button asChild variant="outline">
        <Link href={`/quotations/${id}/print`} target="_blank">
          <Printer /> Cetak / PDF
        </Link>
      </Button>
      {editable && can("quotations.manage") ? (
        <Button asChild variant="outline">
          <Link href={`/quotations/${id}/edit`}>
            <FilePen /> Edit
          </Link>
        </Button>
      ) : null}
      {status === "draft" && can("quotations.manage") ? (
        <ConfirmActionButton variant="outline" title="Tandai quotation terkirim?" description="Gunakan setelah quotation dikirim ke pelanggan." confirmLabel="Tandai terkirim" action={setStatus("sent")}>
          <Send /> Terkirim
        </ConfirmActionButton>
      ) : null}
      {editable && can("quotations.approve") ? (
        <>
          <ConfirmActionButton
            title="Catat persetujuan pelanggan"
            description={expired ? "Quotation sudah kedaluwarsa — perpanjang masa berlaku lewat Edit terlebih dahulu." : "Setelah disetujui, quotation terkunci dan dapat dijadikan pesanan."}
            disabled={expired}
            confirmLabel="Disetujui"
            reason={{ label: "Catatan persetujuan", placeholder: "mis. Disetujui via WhatsApp oleh Bu Rina" }}
            action={setStatus("approved")}
          >
            <CheckCircle2 /> Disetujui
          </ConfirmActionButton>
          <ConfirmActionButton variant="outline" title="Catat penolakan pelanggan" destructive confirmLabel="Ditolak" reason={{ label: "Alasan penolakan", required: true }} action={setStatus("rejected")}>
            <XCircle /> Ditolak
          </ConfirmActionButton>
        </>
      ) : null}
      {(status === "sent" || status === "rejected") && can("quotations.manage") ? (
        <ConfirmActionButton variant="ghost" title="Kembalikan ke draft untuk direvisi?" confirmLabel="Revisi" action={setStatus("draft")}>
          <Undo2 /> Revisi
        </ConfirmActionButton>
      ) : null}
      {status === "approved" && can("orders.manage") ? <ConvertDialog quotationId={id} productionDays={productionDays} /> : null}
      {orderId ? (
        <Button asChild>
          <Link href={`/orders/${orderId}`}>
            <ShoppingCart /> Lihat pesanan
          </Link>
        </Button>
      ) : null}
      {status === "draft" && can("quotations.manage") ? (
        <ConfirmActionButton
          variant="ghost"
          title="Hapus quotation draft?"
          description="Nomor quotation yang sudah terbit tidak akan dipakai ulang."
          destructive
          confirmLabel="Hapus"
          action={() => deleteQuotationAction(id)}
          onDone={() => router.push("/quotations")}
        >
          <Trash2 /> Hapus
        </ConfirmActionButton>
      ) : null}
    </>
  );
}

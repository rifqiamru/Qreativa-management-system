"use client";
import { CheckCircle2, RotateCcw, XCircle } from "lucide-react";
import { ConfirmActionButton } from "@/components/forms/confirm-action-button";
import { useSession } from "@/components/layout/session-context";
import { formatRupiah } from "@/lib/utils/money";
import { refundPaymentAction, rejectPaymentAction, verifyPaymentAction } from "@/features/sales/actions";
import type { PaymentStatus } from "@/features/sales/constants";

export function PaymentActions({ id, number, amount, status }: { id: string; number: string; amount: number; status: PaymentStatus }) {
  const { can } = useSession();
  if (status === "pending" && can("payments.verify")) {
    return (
      <span className="flex flex-wrap justify-end gap-1">
        <ConfirmActionButton
          size="sm"
          title={`Verifikasi ${number}?`}
          description={`Pastikan dana ${formatRupiah(amount)} benar-benar sudah diterima. Pembayaran terverifikasi tidak dapat dihapus — koreksi hanya melalui refund.`}
          confirmLabel="Verifikasi"
          reason={{ label: "Catatan verifikasi (opsional)" }}
          action={(note) => verifyPaymentAction({ paymentId: id, note })}
        >
          <CheckCircle2 /> Verifikasi
        </ConfirmActionButton>
        <ConfirmActionButton
          size="sm"
          variant="outline"
          title={`Tolak ${number}?`}
          destructive
          confirmLabel="Tolak"
          reason={{ label: "Alasan penolakan", required: true }}
          action={(reason) => rejectPaymentAction({ paymentId: id, reason })}
        >
          <XCircle /> Tolak
        </ConfirmActionButton>
      </span>
    );
  }
  if (status === "verified" && can("payments.refund")) {
    return (
      <ConfirmActionButton
        size="sm"
        variant="ghost"
        title={`Refund ${number}?`}
        description="Pembayaran tetap tersimpan dengan status Refund dan nominalnya dikurangkan dari total pembayaran pesanan."
        destructive
        confirmLabel="Refund"
        reason={{ label: "Alasan refund", required: true }}
        action={(reason) => refundPaymentAction({ paymentId: id, reason })}
      >
        <RotateCcw /> Refund
      </ConfirmActionButton>
    );
  }
  return null;
}

"use client";
import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
import { ConfirmActionButton } from "@/components/forms/confirm-action-button";
import { deleteOrderAction } from "../actions";

export function DeleteOrderButton({ orderId }: { orderId: string }) {
  const router = useRouter();
  return (
    <ConfirmActionButton
      variant="ghost"
      title="Hapus pesanan draft?"
      description="Hanya draft tanpa pembayaran yang dapat dihapus. Nomor pesanan tidak dipakai ulang."
      destructive
      confirmLabel="Hapus"
      action={() => deleteOrderAction(orderId)}
      onDone={() => router.push("/orders")}
    >
      <Trash2 /> Hapus
    </ConfirmActionButton>
  );
}

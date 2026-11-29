"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowRight, Ban, Check, PauseCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { useSession } from "@/components/layout/session-context";
import { OrderStatusBadge } from "@/components/shared/status-badges";
import { handleResult } from "@/lib/actions/client";
import { cn } from "@/lib/utils/cn";
import { formatDateTime } from "@/lib/utils/dates";
import { changeOrderStatusAction } from "../actions";
import { metaOf, nextOrderStatuses, ORDER_STATUSES, type OrderStatus } from "../constants";

/** Main workflow shown as a stepper (excluding draft/hold/cancel which are side states). */
const FLOW: OrderStatus[] = ["awaiting_payment", "confirmed", "in_design", "design_approval", "in_production", "quality_control", "ready", "in_delivery", "completed"];

export function OrderWorkflow({ status, holdFrom }: { status: OrderStatus; holdFrom: OrderStatus | null }) {
  const effective = status === "on_hold" ? holdFrom : status;
  const currentIndex = effective ? FLOW.indexOf(effective) : -1;
  return (
    <ol className="flex gap-1 overflow-x-auto pb-1" aria-label="Alur pesanan">
      {FLOW.map((s, i) => {
        const done = currentIndex > i || status === "completed";
        const current = currentIndex === i && status !== "completed";
        return (
          <li key={s} className="flex min-w-24 flex-1 flex-col gap-1">
            <span className={cn("h-1.5 rounded-full", done ? "bg-teal" : current ? (status === "cancelled" ? "bg-destructive" : "bg-brand") : "bg-muted")} />
            <span className={cn("text-[11px]", current ? "font-semibold text-foreground" : "text-muted-foreground")}>{metaOf(ORDER_STATUSES, s).label}</span>
          </li>
        );
      })}
    </ol>
  );
}

export function OrderStatusActions({ orderId, status, holdFrom, paidAmount }: { orderId: string; status: OrderStatus; holdFrom: OrderStatus | null; paidAmount: number }) {
  const router = useRouter();
  const { can } = useSession();
  const [target, setTarget] = useState<OrderStatus | null>(null);
  const options = nextOrderStatuses(status, holdFrom).filter((s) => (s === "cancelled" ? can("orders.cancel") : can("orders.status")));
  if (options.length === 0) return null;

  const needsReason = target === "cancelled" || target === "on_hold" || (target === "confirmed" && paidAmount === 0);
  const label = target ? metaOf(ORDER_STATUSES, target).label : "";

  return (
    <div className="flex flex-wrap gap-2">
      {options.map((s) => {
        const Icon = s === "cancelled" ? Ban : s === "on_hold" ? PauseCircle : s === "completed" ? Check : ArrowRight;
        return (
          <Button
            key={s}
            size="sm"
            variant={s === "cancelled" ? "outline" : s === "on_hold" ? "outline" : "default"}
            className={cn(s === "cancelled" && "text-destructive")}
            onClick={() => setTarget(s)}
          >
            <Icon /> {status === "on_hold" && s !== "cancelled" ? `Lanjutkan (${metaOf(ORDER_STATUSES, s).label})` : metaOf(ORDER_STATUSES, s).label}
          </Button>
        );
      })}
      <ConfirmDialog
        open={target !== null}
        onOpenChange={(o) => !o && setTarget(null)}
        title={target === "cancelled" ? "Batalkan pesanan?" : `Ubah status ke "${label}"?`}
        description={
          target === "cancelled"
            ? "Pesanan tidak dihapus. Pembayaran terverifikasi tetap tercatat dan perlu direfund bila dikembalikan."
            : target === "confirmed" && paidAmount === 0
              ? "Belum ada DP terverifikasi. Isi alasan untuk mengonfirmasi tanpa DP."
              : "Perubahan status dicatat beserta waktu dan pengguna."
        }
        destructive={target === "cancelled"}
        confirmLabel={target === "cancelled" ? "Batalkan pesanan" : "Ubah status"}
        reason={{
          label: target === "cancelled" ? "Alasan pembatalan" : target === "on_hold" ? "Alasan penundaan" : "Catatan",
          required: needsReason,
        }}
        onConfirm={async (note) => {
          if (!target) return false;
          const r = await changeOrderStatusAction({ orderId, status: target, note });
          handleResult(r);
          if (!r.ok) return false;
          router.refresh();
          return true;
        }}
      />
    </div>
  );
}

export interface HistoryEntry {
  id: string;
  from: OrderStatus | null;
  to: OrderStatus;
  note: string | null;
  at: string;
  actor: string | null;
}

export function StatusHistory({ entries }: { entries: HistoryEntry[] }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Riwayat status</CardTitle>
      </CardHeader>
      <CardContent>
        <ol className="space-y-3">
          {entries.map((h) => (
            <li key={h.id} className="flex gap-3 text-sm">
              <span className="mt-1.5 size-2 shrink-0 rounded-full bg-brand" aria-hidden />
              <div className="min-w-0">
                <p className="flex flex-wrap items-center gap-1">
                  {h.from ? (
                    <>
                      <OrderStatusBadge status={h.from} /> <ArrowRight className="size-3 text-muted-foreground" />
                    </>
                  ) : null}
                  <OrderStatusBadge status={h.to} />
                </p>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  {formatDateTime(h.at)}
                  {h.actor ? ` · ${h.actor}` : ""}
                </p>
                {h.note ? <p className="mt-0.5 text-sm">{h.note}</p> : null}
              </div>
            </li>
          ))}
        </ol>
      </CardContent>
    </Card>
  );
}

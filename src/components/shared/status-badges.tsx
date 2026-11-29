import { Badge } from "@/components/ui/badge";
import { metaOf, ORDER_STATUSES, PAYMENT_STATUSES, QUOTATION_STATUSES, type OrderStatus, type PaymentStatus, type QuotationStatus } from "@/features/sales/constants";
import { stageMeta, type LeadStage } from "@/features/crm/constants";

export function OrderStatusBadge({ status }: { status: OrderStatus }) {
  const m = metaOf(ORDER_STATUSES, status);
  return <Badge variant={m.variant}>{m.label}</Badge>;
}
export function QuotationStatusBadge({ status, expired }: { status: QuotationStatus; expired?: boolean }) {
  if (expired && (status === "draft" || status === "sent")) return <Badge variant="destructive">Kedaluwarsa</Badge>;
  const m = metaOf(QUOTATION_STATUSES, status);
  return <Badge variant={m.variant}>{m.label}</Badge>;
}
export function PaymentStatusBadge({ status }: { status: PaymentStatus }) {
  const m = metaOf(PAYMENT_STATUSES, status);
  return <Badge variant={m.variant}>{m.label}</Badge>;
}
export function LeadStageBadge({ stage }: { stage: LeadStage }) {
  const m = stageMeta(stage);
  return <Badge variant={m.variant}>{m.label}</Badge>;
}

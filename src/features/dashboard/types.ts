import { z } from "zod";

const n = z.number();
const orderStatus = z.string();

/** Shape returned by public.dashboard_summary(). Nullable blocks are hidden by permission. */
export const dashboardSchema = z.object({
  period: z.object({ from: z.string(), to: z.string(), granularity: z.enum(["day", "month"]) }),
  orders: z
    .object({ total: n, new: n, in_process: n, awaiting_payment: n, overdue: n, completed_in_period: n, cancelled_in_period: n })
    .nullable(),
  revenue: n.nullable(),
  payments_received: n.nullable(),
  pending_payments: z.object({ count: n, amount: n }).nullable(),
  receivables: n.nullable(),
  expenses: n.nullable(),
  estimated_profit: n.nullable(),
  sales_series: z.array(z.object({ bucket: z.string(), revenue: n.nullable(), received: n.nullable() })),
  status_breakdown: z.array(z.object({ status: orderStatus, count: n })).nullable(),
  follow_ups: z
    .array(
      z.object({
        id: z.string(), number: z.string(), title: z.string(), customer: z.string(), status: orderStatus, deadline: z.string().nullable(),
        balance_due: n.nullable(), reason: z.enum(["overdue", "due_soon", "awaiting_payment", "draft", "on_hold"]),
      }),
    )
    .nullable(),
  leads: z.object({ open: n, follow_up_due: n, won_in_period: n }).nullable(),
  recent_activity: z
    .array(
      z.object({
        id: z.string(), action: z.string(), entity_type: z.string(), entity_id: z.string().nullable(), entity_label: z.string().nullable(),
        summary: z.string().nullable(), created_at: z.string(), actor: z.string().nullable(),
      }),
    )
    .nullable(),
  can: z.object({ orders: z.boolean(), finance: z.boolean(), costs: z.boolean(), leads: z.boolean(), activity: z.boolean() }),
});
export type DashboardData = z.infer<typeof dashboardSchema>;

export const PERIOD_PRESETS = [
  { value: "7d", label: "7 hari" },
  { value: "30d", label: "30 hari" },
  { value: "month", label: "Bulan ini" },
  { value: "90d", label: "90 hari" },
  { value: "year", label: "Tahun ini" },
] as const;
export type PeriodPreset = (typeof PERIOD_PRESETS)[number]["value"];

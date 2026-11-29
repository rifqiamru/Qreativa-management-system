import "server-only";
import type { AttentionItem } from "@/components/layout/app-shell";
import { can } from "@/lib/permissions";
import type { Session } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { formatDate, todayInTz, addDays } from "@/lib/utils/dates";
import { formatRupiah } from "@/lib/utils/money";

/** Topbar notifications: live items that need action, scoped by permission. */
export async function getAttentionItems(session: Session): Promise<AttentionItem[]> {
  const supabase = await createSupabaseServerClient();
  const today = todayInTz();
  const items: AttentionItem[] = [];
  const tasks: Promise<void>[] = [];

  if (can(session, "payments.verify")) {
    tasks.push(
      (async () => {
        const { data } = await supabase
          .from("payments")
          .select("id, number, amount, orders(number)")
          .eq("status", "pending")
          .order("created_at", { ascending: true })
          .limit(5);
        for (const p of data ?? []) {
          items.push({
            id: `pay-${p.id}`,
            title: `Verifikasi ${p.number}`,
            description: `${formatRupiah(p.amount)} · ${p.orders?.number ?? ""}`,
            href: `/payments?status=pending`,
            tone: "warning",
          });
        }
      })(),
    );
  }
  if (can(session, "orders.view")) {
    tasks.push(
      (async () => {
        const { data } = await supabase
          .from("orders")
          .select("id, number, title, deadline")
          .not("status", "in", "(completed,cancelled,draft)")
          .lte("deadline", addDays(today, 2))
          .order("deadline", { ascending: true })
          .limit(5);
        for (const o of data ?? []) {
          const overdue = (o.deadline ?? "") < today;
          items.push({
            id: `ord-${o.id}`,
            title: `${o.number} ${overdue ? "terlambat" : "mendekati deadline"}`,
            description: `${o.title} · deadline ${formatDate(o.deadline)}`,
            href: `/orders/${o.id}`,
            tone: overdue ? "danger" : "warning",
          });
        }
      })(),
    );
  }
  if (can(session, "leads.view")) {
    tasks.push(
      (async () => {
        const { data } = await supabase
          .from("leads")
          .select("id, name, next_follow_up_at")
          .is("deleted_at", null)
          .not("stage", "in", "(won,lost)")
          .lte("next_follow_up_at", new Date().toISOString())
          .order("next_follow_up_at", { ascending: true })
          .limit(5);
        for (const l of data ?? []) {
          items.push({ id: `lead-${l.id}`, title: `Follow-up ${l.name}`, description: "Jadwal follow-up sudah tiba", href: `/leads/${l.id}`, tone: "info" });
        }
      })(),
    );
  }
  await Promise.all(tasks);
  const rank = { danger: 0, warning: 1, info: 2 } as const;
  return items.sort((a, b) => rank[a.tone] - rank[b.tone]);
}

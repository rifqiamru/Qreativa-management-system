-- =====================================================================
-- QMS 0009 — Reporting views & dashboard
-- =====================================================================

-- Per-customer transaction totals (security_invoker: respects caller's RLS).
create view public.customer_stats with (security_invoker = true) as
select
  c.id as customer_id,
  count(o.id) filter (where o.status not in ('draft', 'cancelled'))::integer as order_count,
  coalesce(sum(o.grand_total) filter (where o.status not in ('draft', 'cancelled')), 0)::bigint as total_order_value,
  coalesce(sum(o.paid_amount), 0)::bigint as total_paid,
  coalesce(sum(o.balance_due) filter (where o.status not in ('draft', 'cancelled')), 0)::bigint as outstanding,
  max(o.order_date) filter (where o.status not in ('draft', 'cancelled')) as last_order_date
from public.customers c
left join public.orders o on o.customer_id = c.id
group by c.id;

-- Estimated vs actual HPP and profit per order. Rows only for `costs.view`.
-- Profit is computed on net revenue (grand total minus tax, which is a pass-through).
create view public.order_financials with (security_invoker = true) as
select
  o.id as order_id,
  o.grand_total,
  o.tax_amount,
  (o.grand_total - o.tax_amount)::bigint as net_revenue,
  coalesce(sum(c.amount) filter (where c.kind = 'estimate'), 0)::bigint as estimated_cost,
  coalesce(sum(c.amount) filter (where c.kind = 'actual'), 0)::bigint as actual_cost,
  (o.grand_total - o.tax_amount - coalesce(sum(c.amount) filter (where c.kind = 'estimate'), 0))::bigint as estimated_profit,
  (o.grand_total - o.tax_amount - coalesce(sum(c.amount) filter (where c.kind = 'actual'), 0))::bigint as actual_profit
from public.orders o
left join public.order_costs c on c.order_id = o.id
where app.has_permission('costs.view')
group by o.id;

-- Dashboard summary for a period. Figures the caller may not see are returned as null.
create or replace function public.dashboard_summary(p_from date, p_to date)
returns jsonb
language plpgsql
stable
security definer
set search_path = pg_catalog, public
as $$
declare
  v_orders boolean := app.has_permission('orders.view');
  v_fin boolean := app.has_permission('payments.view');
  v_cost boolean := app.has_permission('costs.view');
  v_leads boolean := app.has_permission('leads.view');
  v_activity boolean := app.has_permission('activity.view');
  v_monthly boolean;
  v_today date := app.today();
  v_result jsonb;
begin
  perform app.require_permission('dashboard.view');
  if p_from is null or p_to is null or p_to < p_from then
    perform app.fail('P0001', 'Periode tidak valid');
  end if;
  if p_to - p_from > 1100 then
    perform app.fail('P0001', 'Periode maksimal 3 tahun');
  end if;
  v_monthly := (p_to - p_from) > 62;

  with period_orders as (
    select o.* from public.orders o where o.order_date between p_from and p_to and o.status not in ('draft', 'cancelled')
  ),
  buckets as (
    select (case when v_monthly then date_trunc('month', d) else d end)::date as bucket
    from generate_series(p_from::timestamp, p_to::timestamp, interval '1 day') d
    group by 1
  )
  select jsonb_build_object(
    'period', jsonb_build_object('from', p_from, 'to', p_to, 'granularity', case when v_monthly then 'month' else 'day' end),
    'orders', case when v_orders then (
      select jsonb_build_object(
        'total', (select count(*) from public.orders where order_date between p_from and p_to and status <> 'cancelled'),
        'new', count(*) filter (where status in ('draft', 'awaiting_payment', 'confirmed')),
        'in_process', count(*) filter (where status in ('in_design', 'design_approval', 'in_production', 'quality_control', 'ready', 'in_delivery', 'on_hold')),
        'awaiting_payment', count(*) filter (where status = 'awaiting_payment'),
        'overdue', count(*) filter (where deadline < v_today and status not in ('completed', 'cancelled', 'draft')),
        'completed_in_period', (select count(*) from public.orders where status = 'completed' and (completed_at at time zone 'Asia/Jakarta')::date between p_from and p_to),
        'cancelled_in_period', (select count(*) from public.orders where status = 'cancelled' and (cancelled_at at time zone 'Asia/Jakarta')::date between p_from and p_to)
      ) from public.orders where status not in ('completed', 'cancelled')
    ) end,
    'revenue', case when v_orders then (select coalesce(sum(grand_total), 0) from period_orders) end,
    'payments_received', case when v_fin then (
      select coalesce(sum(amount), 0) from public.payments where status = 'verified' and payment_date between p_from and p_to) end,
    'pending_payments', case when v_fin then (
      select jsonb_build_object('count', count(*), 'amount', coalesce(sum(amount), 0)) from public.payments where status = 'pending') end,
    'receivables', case when v_fin then (
      select coalesce(sum(balance_due), 0) from public.orders where status not in ('draft', 'cancelled')) end,
    'expenses', case when v_cost then (
      select coalesce(sum(c.amount), 0) from public.order_costs c join public.orders o on o.id = c.order_id
       where c.kind = 'actual' and c.incurred_on between p_from and p_to and o.status <> 'cancelled') end,
    'estimated_profit', case when v_cost then (
      select coalesce(sum(po.grand_total - po.tax_amount), 0)
             - coalesce((select sum(c.amount) from public.order_costs c join period_orders p2 on p2.id = c.order_id where c.kind = 'estimate'), 0)
        from period_orders po) end,
    'sales_series', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'bucket', b.bucket,
        'revenue', case when v_orders then coalesce((
          select sum(grand_total) from period_orders po
           where (case when v_monthly then date_trunc('month', po.order_date)::date else po.order_date end) = b.bucket), 0) end,
        'received', case when v_fin then coalesce((
          select sum(amount) from public.payments p
           where p.status = 'verified' and p.payment_date between p_from and p_to
             and (case when v_monthly then date_trunc('month', p.payment_date)::date else p.payment_date end) = b.bucket), 0) end
      ) order by b.bucket), '[]'::jsonb)
      from buckets b),
    'status_breakdown', case when v_orders then (
      select coalesce(jsonb_agg(jsonb_build_object('status', s.status, 'count', s.n) order by s.n desc), '[]'::jsonb)
        from (select status, count(*) as n from public.orders
               where order_date between p_from and p_to group by status) s) end,
    'follow_ups', case when v_orders then (
      select coalesce(jsonb_agg(f order by f ->> 'priority', f ->> 'deadline'), '[]'::jsonb) from (
        select jsonb_build_object(
          'id', o.id, 'number', o.number, 'title', o.title, 'customer', c.name, 'status', o.status,
          'deadline', o.deadline, 'balance_due', case when v_fin then o.balance_due end,
          'reason', case
            when o.deadline < v_today then 'overdue'
            when o.deadline <= v_today + 3 then 'due_soon'
            when o.status = 'awaiting_payment' then 'awaiting_payment'
            when o.status = 'draft' then 'draft'
            else 'on_hold' end,
          'priority', case
            when o.deadline < v_today then 1
            when o.deadline <= v_today + 3 then 2
            when o.status = 'awaiting_payment' then 3
            else 4 end
        ) as f
        from public.orders o join public.customers c on c.id = o.customer_id
        where o.status not in ('completed', 'cancelled')
          and (o.deadline <= v_today + 3 or o.status in ('awaiting_payment', 'on_hold', 'draft'))
        order by case when o.deadline < v_today then 1 when o.deadline <= v_today + 3 then 2 else 3 end, o.deadline nulls last
        limit 10) x) end,
    'leads', case when v_leads then (
      select jsonb_build_object(
        'open', count(*) filter (where stage not in ('won', 'lost')),
        'follow_up_due', count(*) filter (where stage not in ('won', 'lost') and next_follow_up_at < (v_today + 1)::timestamp at time zone 'Asia/Jakarta'),
        'won_in_period', count(*) filter (where stage = 'won' and (updated_at at time zone 'Asia/Jakarta')::date between p_from and p_to))
      from public.leads where deleted_at is null) end,
    'recent_activity', case when v_activity then (
      select coalesce(jsonb_agg(a order by a ->> 'created_at' desc), '[]'::jsonb) from (
        select jsonb_build_object('id', l.id, 'action', l.action, 'entity_type', l.entity_type, 'entity_id', l.entity_id,
                                  'entity_label', l.entity_label, 'summary', l.summary, 'created_at', l.created_at,
                                  'actor', p.full_name) as a
        from public.activity_logs l left join public.profiles p on p.id = l.actor_id
        order by l.created_at desc limit 10) x) end,
    'can', jsonb_build_object('orders', v_orders, 'finance', v_fin, 'costs', v_cost, 'leads', v_leads, 'activity', v_activity)
  ) into v_result;
  return v_result;
end;
$$;
revoke execute on function public.dashboard_summary(date, date) from public, anon;
grant execute on function public.dashboard_summary(date, date) to authenticated;

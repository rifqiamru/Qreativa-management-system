import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { bpToPercent, formatQty, formatRupiah } from "@/lib/utils/money";
import { PRODUCTION_METHODS } from "../constants";

export interface ViewItem {
  id: string;
  name: string;
  specification: string | null;
  quantity: number;
  unit: string;
  unit_price: number;
  discount_amount: number;
  line_total: number;
  production_method?: string;
  requires_design?: boolean;
}

export interface ViewTotals {
  subtotal: number;
  discount_amount: number;
  additional_cost: number;
  additional_cost_label: string | null;
  tax_rate_bp: number;
  tax_amount: number;
  shipping_cost: number;
  grand_total: number;
}

export function ItemsTable({ items, showProduction = false }: { items: ViewItem[]; showProduction?: boolean }) {
  return (
    <Table>
      <TableHeader>
        <TableRow className="hover:bg-transparent">
          <TableHead className="w-8">#</TableHead>
          <TableHead>Item & spesifikasi</TableHead>
          <TableHead className="text-right">Qty</TableHead>
          <TableHead className="text-right">Harga</TableHead>
          <TableHead className="text-right">Diskon</TableHead>
          <TableHead className="text-right">Jumlah</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {items.map((i, idx) => (
          <TableRow key={i.id} className="align-top">
            <TableCell className="text-muted-foreground">{idx + 1}</TableCell>
            <TableCell className="min-w-56">
              <p className="font-medium">{i.name}</p>
              {i.specification ? <p className="whitespace-pre-wrap text-xs text-muted-foreground">{i.specification}</p> : null}
              {showProduction ? (
                <p className="mt-1 flex flex-wrap gap-1">
                  <Badge variant="secondary">{PRODUCTION_METHODS.find((m) => m.value === i.production_method)?.label ?? i.production_method}</Badge>
                  {i.requires_design ? <Badge variant="default">Perlu desain</Badge> : null}
                </p>
              ) : null}
            </TableCell>
            <TableCell className="whitespace-nowrap text-right tabular-nums">
              {formatQty(i.quantity)} {i.unit}
            </TableCell>
            <TableCell className="whitespace-nowrap text-right tabular-nums">{formatRupiah(i.unit_price)}</TableCell>
            <TableCell className="whitespace-nowrap text-right tabular-nums">{i.discount_amount ? formatRupiah(i.discount_amount) : "—"}</TableCell>
            <TableCell className="whitespace-nowrap text-right font-medium tabular-nums">{formatRupiah(i.line_total)}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

export function TotalsSummary({ t, className }: { t: ViewTotals; className?: string }) {
  const rows: [string, number][] = [["Subtotal", t.subtotal]];
  if (t.discount_amount) rows.push(["Diskon", -t.discount_amount]);
  if (t.additional_cost) rows.push([t.additional_cost_label || "Biaya tambahan", t.additional_cost]);
  if (t.tax_rate_bp) rows.push([`Pajak ${bpToPercent(t.tax_rate_bp)}%`, t.tax_amount]);
  if (t.shipping_cost) rows.push(["Ongkos kirim", t.shipping_cost]);
  return (
    <dl className={className ?? "ml-auto w-full max-w-sm space-y-1 text-sm"}>
      {rows.map(([label, value]) => (
        <div key={label} className="flex justify-between gap-4">
          <dt className="text-muted-foreground">{label}</dt>
          <dd className="tabular-nums">{value < 0 ? `− ${formatRupiah(-value)}` : formatRupiah(value)}</dd>
        </div>
      ))}
      <div className="flex justify-between gap-4 border-t pt-2 text-base font-semibold">
        <dt>Grand total</dt>
        <dd className="tabular-nums">{formatRupiah(t.grand_total)}</dd>
      </div>
    </dl>
  );
}

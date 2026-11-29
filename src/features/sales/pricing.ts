import { applyBasisPoints, multiplyPrice, type Rupiah } from "@/lib/utils/money";

/**
 * Document pricing. MUST match the SQL triggers app.compute_line_total() and
 * app.compute_document_totals(); the server always recomputes, this is used
 * for live previews and is covered by unit tests.
 */
export interface PricedItemInput {
  quantity: number;
  unitPrice: Rupiah;
  discountAmount: Rupiah;
}

export interface DocumentChargesInput {
  discountAmount: Rupiah;
  additionalCost: Rupiah;
  shippingCost: Rupiah;
  taxRateBp: number;
}

export interface DocumentTotals {
  lines: { gross: Rupiah; total: Rupiah }[];
  subtotal: Rupiah;
  taxable: Rupiah;
  taxAmount: Rupiah;
  grandTotal: Rupiah;
  errors: string[];
}

export function lineTotal(item: PricedItemInput): { gross: Rupiah; total: Rupiah; error?: string } {
  const gross = multiplyPrice(item.unitPrice, item.quantity);
  if (item.discountAmount > gross) return { gross, total: 0, error: "Diskon item melebihi nilai item" };
  return { gross, total: gross - item.discountAmount };
}

export function computeTotals(items: PricedItemInput[], charges: DocumentChargesInput): DocumentTotals {
  const errors: string[] = [];
  const lines = items.map((item, i) => {
    try {
      const line = lineTotal(item);
      if (line.error) errors.push(`Item ${i + 1}: ${line.error}`);
      return { gross: line.gross, total: line.total };
    } catch (e) {
      errors.push(`Item ${i + 1}: ${e instanceof Error ? e.message : "tidak valid"}`);
      return { gross: 0, total: 0 };
    }
  });
  const subtotal = lines.reduce((sum, l) => sum + l.total, 0);
  if (charges.discountAmount > subtotal + charges.additionalCost) {
    errors.push("Diskon tidak boleh melebihi subtotal ditambah biaya tambahan");
  }
  const taxable = Math.max(0, subtotal - charges.discountAmount + charges.additionalCost);
  const taxAmount = applyBasisPoints(taxable, charges.taxRateBp);
  return { lines, subtotal, taxable, taxAmount, grandTotal: taxable + taxAmount + charges.shippingCost, errors };
}

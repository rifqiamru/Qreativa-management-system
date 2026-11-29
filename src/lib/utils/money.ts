/**
 * Money utilities. All money is an integer number of Rupiah (BIGINT in SQL).
 * Quantity × price uses BigInt on thousandths so no precision is lost, and is
 * rounded half-up exactly like PostgreSQL's round() on non-negative numerics.
 */
export type Rupiah = number;

export const BASIS_POINTS = 10_000;
export const QTY_SCALE = 1_000;
export const MAX_RUPIAH = 999_999_999_999_999; // well inside Number.MAX_SAFE_INTEGER

export function isRupiah(value: unknown): value is Rupiah {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0;
}

export function divRoundHalfUp(numerator: bigint, denominator: bigint): bigint {
  if (denominator <= BigInt(0)) throw new RangeError("Pembagi harus positif");
  if (numerator < BigInt(0)) throw new RangeError("Pembilang harus >= 0");
  const q = numerator / denominator;
  const r = numerator % denominator;
  return r * BigInt(2) >= denominator ? q + BigInt(1) : q;
}

/** Decimal quantity → integer thousandths. Rejects more than 3 decimals. */
export function toMilli(quantity: number): bigint {
  if (!Number.isFinite(quantity) || quantity <= 0) throw new RangeError("Kuantitas harus lebih dari 0");
  const milli = Math.round(quantity * QTY_SCALE);
  if (Math.abs(milli - quantity * QTY_SCALE) > 1e-6) throw new RangeError("Kuantitas maksimal 3 angka desimal");
  return BigInt(milli);
}

function toSafeNumber(value: bigint): number {
  if (value > BigInt(Number.MAX_SAFE_INTEGER)) throw new RangeError("Nilai terlalu besar");
  return Number(value);
}

/** price × quantity rounded half-up to whole Rupiah. */
export function multiplyPrice(price: Rupiah, quantity: number): Rupiah {
  if (!isRupiah(price)) throw new RangeError("Harga harus bilangan bulat Rupiah >= 0");
  return toSafeNumber(divRoundHalfUp(BigInt(price) * toMilli(quantity), BigInt(QTY_SCALE)));
}

/** amount × bp / 10000 rounded half-up. */
export function applyBasisPoints(amount: Rupiah, basisPoints: number): Rupiah {
  if (!isRupiah(amount)) throw new RangeError("Nilai harus bilangan bulat Rupiah >= 0");
  if (!Number.isInteger(basisPoints) || basisPoints < 0 || basisPoints > BASIS_POINTS) throw new RangeError("Persentase harus 0-100%");
  return toSafeNumber(divRoundHalfUp(BigInt(amount) * BigInt(basisPoints), BigInt(BASIS_POINTS)));
}

const idr = new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", minimumFractionDigits: 0, maximumFractionDigits: 0 });
const plain = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 0 });
const qty = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 3 });
const compact = new Intl.NumberFormat("id-ID", { notation: "compact", maximumFractionDigits: 1 });

export function formatRupiah(value: Rupiah | null | undefined): string {
  if (value === null || value === undefined) return "—";
  return idr.format(value).replace(/ /g, " ");
}
export function formatNumber(value: number): string {
  return plain.format(value);
}
export function formatQty(value: number): string {
  return qty.format(value);
}
export function formatCompactRupiah(value: number): string {
  return `Rp ${compact.format(value)}`;
}

/** "Rp 12.500" / "12500" → 12500. */
export function parseRupiahInput(input: string): Rupiah | null {
  const digits = input.replace(/[^0-9]/g, "");
  if (digits === "") return null;
  const value = Number(digits);
  return Number.isSafeInteger(value) && value <= MAX_RUPIAH ? value : null;
}

export function percentToBp(percent: number): number {
  return Math.round(percent * 100);
}
export function bpToPercent(bp: number): number {
  return bp / 100;
}

/** Date helpers. Business dates are in Asia/Jakarta (WIB), matching app.today() in SQL. */
export const BUSINESS_TZ = "Asia/Jakarta";

export function todayInTz(timeZone = BUSINESS_TZ, now = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}

export function addDays(isoDate: string, days: number): string {
  const d = new Date(`${isoDate}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function startOfMonth(isoDate: string): string {
  return `${isoDate.slice(0, 7)}-01`;
}

export function daysBetween(fromIso: string, toIso: string): number {
  return Math.round((Date.parse(`${toIso}T00:00:00Z`) - Date.parse(`${fromIso}T00:00:00Z`)) / 86_400_000);
}

export function isIsoDate(value: unknown): value is string {
  return typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(`${value}T00:00:00Z`));
}

const dateFmt = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const dateLongFmt = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
const dateTimeFmt = new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeStyle: "short", timeZone: BUSINESS_TZ });
const shortFmt = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", timeZone: "UTC" });
const monthFmt = new Intl.DateTimeFormat("id-ID", { month: "short", year: "2-digit", timeZone: "UTC" });

/** "2026-11-29" → "29 Nov 2026". */
export function formatDate(isoDate: string | null | undefined): string {
  if (!isoDate) return "—";
  return dateFmt.format(new Date(`${isoDate.slice(0, 10)}T00:00:00Z`));
}
export function formatDateLong(isoDate: string | null | undefined): string {
  if (!isoDate) return "—";
  return dateLongFmt.format(new Date(`${isoDate.slice(0, 10)}T00:00:00Z`));
}
/** Timestamp → "29 Nov 2026, 14.05" in WIB (deterministic on server and client). */
export function formatDateTime(value: string | null | undefined): string {
  if (!value) return "—";
  return dateTimeFmt.format(new Date(value));
}
export function formatShortDate(isoDate: string): string {
  return shortFmt.format(new Date(`${isoDate.slice(0, 10)}T00:00:00Z`));
}
export function formatMonth(isoDate: string): string {
  return monthFmt.format(new Date(`${isoDate.slice(0, 10)}T00:00:00Z`));
}

/** ISO timestamp → "YYYY-MM-DDTHH:mm" in WIB, for <input type="datetime-local">. */
export function toDateTimeLocal(value: string | null | undefined): string {
  if (!value) return "";
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: BUSINESS_TZ, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  }).formatToParts(new Date(value));
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "00";
  return `${get("year")}-${get("month")}-${get("day")}T${get("hour")}:${get("minute")}`;
}

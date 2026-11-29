import { addDays, daysBetween, isIsoDate, startOfMonth, todayInTz } from "@/lib/utils/dates";
import type { PeriodPreset } from "./types";

/** Resolves the dashboard period from URL params (preset or custom from/to, max ~3 years). */
export function resolvePeriod(params: { period?: string; from?: string; to?: string }, today = todayInTz()) {
  if (isIsoDate(params.from) && isIsoDate(params.to) && params.from <= params.to && daysBetween(params.from, params.to) <= 1100) {
    return { from: params.from, to: params.to, preset: null as PeriodPreset | null };
  }
  const preset = (["7d", "30d", "month", "90d", "year"] as const).find((p) => p === params.period) ?? "30d";
  const from =
    preset === "7d" ? addDays(today, -6) : preset === "90d" ? addDays(today, -89) : preset === "month" ? startOfMonth(today) : preset === "year" ? `${today.slice(0, 4)}-01-01` : addDays(today, -29);
  return { from, to: today, preset };
}

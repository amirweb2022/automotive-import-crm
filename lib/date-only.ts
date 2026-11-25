import { z } from "zod";

const DATE_ONLY = /^(\d{4})-(\d{2})-(\d{2})$/;
const DAY_MS = 86_400_000;

export function dateOnlyToDate(value: string): Date {
  const match = DATE_ONLY.exec(value);
  if (!match) throw new RangeError("Expected an ISO Gregorian date in YYYY-MM-DD format");
  const [, y, m, d] = match;
  const date = new Date(Date.UTC(Number(y), Number(m) - 1, Number(d)));
  if (date.toISOString().slice(0, 10) !== value) throw new RangeError("Invalid calendar date");
  return date;
}

export function instantToTehranDate(value: Date | string): string {
  const instant = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(instant.getTime())) throw new RangeError("Invalid instant");
  const parts = new Intl.DateTimeFormat("en-CA", {
    calendar: "gregory", numberingSystem: "latn", timeZone: "Asia/Tehran",
    year: "numeric", month: "2-digit", day: "2-digit",
  }).formatToParts(instant);
  const fields = Object.fromEntries(parts.map(({ type, value: part }) => [type, part]));
  return `${fields.year}-${fields.month}-${fields.day}`;
}

export function dateAtTimeZoneMidnight(value: string, timeZone = "Asia/Tehran"): Date {
  const date = dateOnlyToDate(value);
  const target = date.getTime();
  const formatter = new Intl.DateTimeFormat("en-US-u-ca-gregory-nu-latn", {
    calendar: "gregory", numberingSystem: "latn", timeZone,
    year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric", second: "numeric", hourCycle: "h23",
  });
  let candidate = target;
  for (let attempt = 0; attempt < 4; attempt++) {
    const parts = Object.fromEntries(formatter.formatToParts(new Date(candidate)).map(({ type, value: part }) => [type, part]));
    const represented = Date.UTC(Number(parts.year), Number(parts.month) - 1, Number(parts.day), Number(parts.hour), Number(parts.minute), Number(parts.second));
    const difference = target - represented;
    candidate += difference;
    if (difference === 0) break;
  }
  return new Date(candidate);
}

export function tehranDateBounds(from?: string, to?: string) {
  const result: { from?: Date; toExclusive?: Date } = {};
  if (from) result.from = dateAtTimeZoneMidnight(from);
  if (to) {
    const following = new Date(dateOnlyToDate(to).getTime() + DAY_MS).toISOString().slice(0, 10);
    result.toExclusive = dateAtTimeZoneMidnight(following);
  }
  return result;
}

export function tehranDateTimeRange(from?: string, to?: string) {
  const bounds = tehranDateBounds(from, to);
  return { ...(bounds.from ? { gte: bounds.from } : {}), ...(bounds.toExclusive ? { lt: bounds.toExclusive } : {}) };
}

export function isDateOnly(value: unknown): value is string {
  if (typeof value !== "string") return false;
  try { dateOnlyToDate(value); return true; } catch { return false; }
}
export const dateOnly = z.string().refine(isDateOnly, "Expected a valid ISO Gregorian date in YYYY-MM-DD format").transform(dateOnlyToDate);
export const dateOnlyText = z.string().refine(isDateOnly, "Expected a valid ISO Gregorian date in YYYY-MM-DD format");

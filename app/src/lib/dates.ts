// Calendar helpers. Dates are plain ISO days (yyyy-mm-dd). Only localDay reads a clock and its time zone.

export type Lang = "en" | "th";

const MONTHS_EN = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const MONTHS_TH = ["ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.", "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค."];

export interface Ymd {
  year: number;
  month: number;
  day: number;
}

/** Parse a real calendar day, or return null. */
export function parseDay(value: string): Ymd | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!m) return null;
  const year = Number(m[1]);
  const month = Number(m[2]);
  const day = Number(m[3]);
  if (year < 1 || month < 1 || month > 12 || day < 1 || day > daysIn(year, month)) return null;
  return { year, month, day };
}

export function daysIn(year: number, month: number): number {
  const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  return [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month - 1];
}

/** 27 Nov 2028, or 27 พ.ย. 2571 with the Buddhist year in Thai. Digits stay Arabic. */
export function formatDay(iso: string, lang: Lang): string {
  const d = parseDay(iso);
  if (!d) return iso;
  return lang === "th"
    ? `${d.day} ${MONTHS_TH[d.month - 1]} ${d.year + 543}`
    : `${d.day} ${MONTHS_EN[d.month - 1]} ${d.year}`;
}

/** The calendar day on the reader's own clock. The UTC day is still yesterday on a Thai morning. */
export function localDay(at: Date = new Date()): string {
  const two = (n: number) => String(n).padStart(2, "0");
  return `${String(at.getFullYear()).padStart(4, "0")}-${two(at.getMonth() + 1)}-${two(at.getDate())}`;
}

/** Days since 0001-01-01 on the proleptic Gregorian calendar. */
export function dayNumber(iso: string): number {
  const d = parseDay(iso);
  if (!d) return NaN;
  const y = d.year - 1;
  let n = y * 365 + Math.floor(y / 4) - Math.floor(y / 100) + Math.floor(y / 400);
  for (let m = 1; m < d.month; m++) n += daysIn(d.year, m);
  return n + d.day - 1;
}

/** Whole calendar months from `from` to `to` (to >= from), then the remaining days. */
export function monthsAndDays(from: string, to: string): { months: number; days: number } {
  const a = parseDay(from)!;
  const b = parseDay(to)!;
  let months = (b.year - a.year) * 12 + (b.month - a.month);
  const anchor = (n: number) => {
    const total = a.month - 1 + n;
    const year = a.year + Math.floor(total / 12);
    const month = (total % 12) + 1;
    const day = Math.min(a.day, daysIn(year, month));
    return `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  };
  if (anchor(months) > to) months -= 1;
  return { months, days: dayNumber(to) - dayNumber(anchor(months)) };
}

export function durationText(span: { months: number; days: number }, lang: Lang): string {
  const { months, days } = span;
  if (lang === "th") {
    const parts: string[] = [];
    if (months) parts.push(`${months} เดือน`);
    if (days || !months) parts.push(`${days} วัน`);
    return parts.join(" ");
  }
  const parts: string[] = [];
  if (months) parts.push(`${months} ${months === 1 ? "month" : "months"}`);
  if (days || !months) parts.push(`${days} ${days === 1 ? "day" : "days"}`);
  return parts.join(" and ");
}

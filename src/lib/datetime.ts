import { now, getLocalTimeZone } from "@internationalized/date";

const pad2 = (n: number) => String(n).padStart(2, "0");

/** Date-order presets. European day/month/year is the default. */
export const DATE_LOCALE_EUROPEAN = "en-GB"; // DD/MM/YYYY
export const DATE_LOCALE_US = "en-US"; // MM/DD/YYYY

/** Format a stored "YYYY-MM-DD" date for display in the given BCP-47 locale. */
export function formatDate(isoDate: string, locale: string, options: Intl.DateTimeFormatOptions): string {
  return new Date(`${isoDate}T00:00`).toLocaleDateString(locale, options);
}

/** Shift a "YYYY-MM-DD" date by whole days (DST-safe: computed at UTC noon). */
export function shiftDate(isoDate: string, days: number): string {
  const d = new Date(`${isoDate}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** "auto" follows the device's current timezone; anything else is an IANA name. */
export function resolveTimeZone(timezone: string): string {
  return timezone === "auto" ? getLocalTimeZone() : timezone;
}

/** Current wall-clock date/time in the given (possibly "auto") timezone. */
export function nowParts(timezone: string): { date: string; time: string } {
  const zdt = now(resolveTimeZone(timezone));
  return {
    date: `${zdt.year}-${pad2(zdt.month)}-${pad2(zdt.day)}`,
    time: `${pad2(zdt.hour)}:${pad2(zdt.minute)}`,
  };
}

/**
 * Like nowParts, but the date is the *journal day*: before the cutoff
 * ("HH:MM", e.g. "02:00") the previous day is still running, so a 00:30
 * write-up is dated yesterday. The time stays the real wall clock; `shifted`
 * reports whether the cutoff moved the date (so the UI can say so).
 */
export function journalNowParts(timezone: string, cutoff: string): { date: string; time: string; shifted: boolean } {
  const { date, time } = nowParts(timezone);
  const shifted = time < cutoff; // "HH:MM" compares correctly as strings
  return { date: shifted ? shiftDate(date, -1) : date, time, shifted };
}

/** Render a stored "HH:MM" (24h) time string per the 12h/24h display setting. */
export function formatClockTime(time: string, use24Hour: boolean): string {
  if (use24Hour) return time;
  const [h, m] = time.split(":").map(Number);
  const period = h < 12 ? "AM" : "PM";
  const h12 = h % 12 || 12;
  return `${h12}:${pad2(m)} ${period}`;
}

/** A short, curated list of widely-used zones for the settings picker (not the full ~400-entry IANA set). */
const COMMON_TIMEZONES = [
  "UTC",
  "Pacific/Honolulu",
  "America/Anchorage",
  "America/Los_Angeles",
  "America/Denver",
  "America/Chicago",
  "America/New_York",
  "America/Sao_Paulo",
  "Atlantic/Azores",
  "Europe/London",
  "Europe/Paris",
  "Europe/Berlin",
  "Europe/Athens",
  "Europe/Moscow",
  "Africa/Cairo",
  "Africa/Johannesburg",
  "Asia/Dubai",
  "Asia/Karachi",
  "Asia/Kolkata",
  "Asia/Dhaka",
  "Asia/Bangkok",
  "Asia/Jakarta",
  "Asia/Shanghai",
  "Asia/Singapore",
  "Asia/Tokyo",
  "Asia/Seoul",
  "Australia/Perth",
  "Australia/Sydney",
  "Pacific/Auckland",
];

/** IANA zone names for the settings picker. Always includes the device's own zone. */
export function timezoneOptions(): string[] {
  const local = getLocalTimeZone();
  return [...new Set([...COMMON_TIMEZONES, local])];
}

/** "14:32 · UTC+2" for the given (possibly "auto") timezone, per the 12h/24h setting. */
export function zoneNowLabel(timezone: string, use24Hour: boolean): string {
  const tz = resolveTimeZone(timezone);
  const at = new Date();
  const time = at.toLocaleTimeString(undefined, {
    hour: "numeric",
    minute: "2-digit",
    hour12: !use24Hour,
    timeZone: tz,
  });
  const offset =
    new Intl.DateTimeFormat("en-US", { timeZone: tz, timeZoneName: "shortOffset" })
      .formatToParts(at)
      .find((p) => p.type === "timeZoneName")?.value.replace("GMT", "UTC") ?? "";
  return `${time} · ${offset}`;
}

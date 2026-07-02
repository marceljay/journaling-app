import { now, getLocalTimeZone } from "@internationalized/date";

const pad2 = (n: number) => String(n).padStart(2, "0");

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

/** Render a stored "HH:MM" (24h) time string per the 12h/24h display setting. */
export function formatClockTime(time: string, use24Hour: boolean): string {
  if (use24Hour) return time;
  const [h, m] = time.split(":").map(Number);
  const period = h < 12 ? "AM" : "PM";
  const h12 = h % 12 || 12;
  return `${h12}:${pad2(m)} ${period}`;
}

/** IANA zone names for the settings picker, with "auto" first. */
export function timezoneOptions(): string[] {
  if (typeof Intl.supportedValuesOf === "function") {
    return Intl.supportedValuesOf("timeZone");
  }
  return [getLocalTimeZone()];
}

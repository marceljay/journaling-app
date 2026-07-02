/**
 * Continuous-typing date+time entry: DDMMYYYYHHMM (12 digits, no separators
 * needed while typing — e.g. "010820222359" → 2022-08-01 23:59).
 */

/** Inserts the DD.MM.YYYY HH:MM separators as digits accumulate. */
export function formatTypedDateTime(digits: string): string {
  const d = digits.slice(0, 2);
  const m = digits.slice(2, 4);
  const y = digits.slice(4, 8);
  const hh = digits.slice(8, 10);
  const mm = digits.slice(10, 12);
  let out = d;
  if (digits.length > 2) out += `.${m}`;
  if (digits.length > 4) out += `.${y}`;
  if (digits.length > 8) out += ` ${hh}`;
  if (digits.length > 10) out += `:${mm}`;
  return out;
}

/** Parses a full 12-digit DDMMYYYYHHMM buffer; null until complete or invalid. */
export function parseTypedDateTime(digits: string): { date: string; time: string } | null {
  if (digits.length !== 12) return null;
  const day = digits.slice(0, 2);
  const month = digits.slice(2, 4);
  const year = digits.slice(4, 8);
  const hour = digits.slice(8, 10);
  const minute = digits.slice(10, 12);

  const y = Number(year);
  const mo = Number(month);
  const d = Number(day);
  const h = Number(hour);
  const mi = Number(minute);
  if (y < 1900 || y > 2100 || mo < 1 || mo > 12 || h > 23 || mi > 59) return null;

  const check = new Date(y, mo - 1, d);
  if (check.getFullYear() !== y || check.getMonth() !== mo - 1 || check.getDate() !== d) return null;

  return { date: `${year}-${month}-${day}`, time: `${hour}:${minute}` };
}

/** Converts stored "YYYY-MM-DD" + "HH:MM" into the 12-digit typing buffer. */
export function toTypedDigits(date: string, time: string): string {
  const [y, m, d] = date.split("-");
  const [h, mi] = (time || "00:00").split(":");
  return `${d}${m}${y}${h}${mi}`;
}

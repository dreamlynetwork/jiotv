export const EPG_TIMEZONE = "Asia/Kolkata";

const DATE_KEY_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const CHANNEL_ID_RE = /^[A-Za-z0-9._-]{1,64}$/;

export function isValidEpgChannelId(id: string): boolean {
  return CHANNEL_ID_RE.test(id);
}

/** Validates a calendar date string in YYYY-MM-DD format (rejecting impossible dates like 2026-02-31). */
export function isValidDateKey(raw: string): boolean {
  const m = DATE_KEY_RE.exec(raw);
  if (!m) return false;
  const year = Number(m[1]);
  const month = Number(m[2]);
  const day = Number(m[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;
  const dt = new Date(Date.UTC(year, month - 1, day));
  return dt.getUTCFullYear() === year && dt.getUTCMonth() === month - 1 && dt.getUTCDate() === day;
}

/** Formats a Unix ms timestamp as YYYY-MM-DD in the given IANA timezone (default IST). */
export function dateKeyForMs(ms: number, timeZone = EPG_TIMEZONE): string {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date(ms));
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "00";
  return `${get("year")}-${get("month")}-${get("day")}`;
}

/** Today's YYYY-MM-DD key in IST — evaluated dynamically so date-based schedules roll over daily. */
export function getTodayDateKey(nowMs = Date.now(), timeZone = EPG_TIMEZONE): string {
  return dateKeyForMs(nowMs, timeZone);
}

/** Integer day offset of `dateKey` relative to today (`0` = today, `1` = tomorrow, `-1` = yesterday). */
export function dateKeyToDayOffset(dateKey: string, nowMs = Date.now(), timeZone = EPG_TIMEZONE): number {
  const todayKey = getTodayDateKey(nowMs, timeZone);
  const toUtcDayMs = (key: string) => {
    const [y, m, d] = key.split("-").map(Number);
    return Date.UTC(y, m - 1, d);
  };
  return Math.round((toUtcDayMs(dateKey) - toUtcDayMs(todayKey)) / 86_400_000);
}

/** Filters programmes that start or overlap the target YYYY-MM-DD calendar date in IST, sorted by start time. */
export function filterProgramsByDate<T extends { startMs: number; stopMs: number }>(
  programs: T[],
  dateKey: string,
  timeZone = EPG_TIMEZONE
): T[] {
  return programs
    .filter((p) => {
      const startKey = dateKeyForMs(p.startMs, timeZone);
      const endKey = dateKeyForMs(Math.max(p.startMs, p.stopMs - 1), timeZone);
      return startKey === dateKey || endKey === dateKey;
    })
    .sort((a, b) => a.startMs - b.startMs);
}

/** Picks the currently airing programme and the immediately upcoming programme. */
export function pickCurrentAndNext<T extends { startMs: number; stopMs: number }>(
  programs: T[],
  nowMs = Date.now()
): { current: T | null; next: T | null } {
  const sorted = [...programs].sort((a, b) => a.startMs - b.startMs);
  const curIdx = sorted.findIndex((p) => p.startMs <= nowMs && p.stopMs > nowMs);
  const current = curIdx >= 0 ? sorted[curIdx] : null;
  let next: T | null = null;
  if (current) {
    next = sorted.find((p, idx) => idx > curIdx && p.startMs >= current.startMs && p.stopMs > current.stopMs) ?? null;
  } else {
    next = sorted.find((p) => p.startMs > nowMs) ?? null;
  }
  return { current, next };
}

import { jio } from "../config";
import type { EpgProgram } from "./extraCatalog";
import { dateKeyToDayOffset, filterProgramsByDate, getTodayDateKey } from "./epgHelpers";
export type { EpgProgram };

const POSTER_BASE = "https://jiotv.catchup.cdn.jio.com/dare_images/shows/";
const EPG_DATA_URL = "https://jiotv.data.cdn.jio.com/apis/v1.3/getepg/get/";
const EPG_API_FALLBACK_URL = "https://jiotvapi.cdn.jio.com/apis/v1.3/getepg/get";

// Offsets: offset 0 is today (IST), negative offsets (-1..-7) are past days (catch-up), positive (1..2) are forward.
const DEFAULT_OFFSETS = [-2, -1, 0, 1];
const FULL_CATCHUP_OFFSETS = [-7, -6, -5, -4, -3, -2, -1, 0, 1];
const TTL_MS = 30 * 60 * 1000;
const cache = new Map<string, { at: number; programs: EpgProgram[] }>();

export async function fetchOffset(channelId: string, offset: number): Promise<EpgProgram[]> {
  const query = `?offset=${offset}&channel_id=${encodeURIComponent(channelId)}&langId=6`;
  const headers = {
    "User-Agent": jio.USER_AGENT,
    appname: jio.APP_NAME,
    os: jio.OS,
    devicetype: jio.DEVICE_TYPE,
  };
  let epgList: any[] = [];
  for (const base of [EPG_DATA_URL, EPG_API_FALLBACK_URL]) {
    try {
      const res = await fetch(`${base}${query}`, {
        headers,
        signal: AbortSignal.timeout(10_000),
      });
      if (!res.ok) continue;
      const json = (await res.json()) as any;
      if (Array.isArray(json.epg) && json.epg.length > 0) {
        epgList = json.epg;
        break;
      }
    } catch {
      /* try fallback endpoint */
    }
  }
  return epgList
    .map((o: any) => {
      const rawPoster =
        typeof o.episodePoster === "string" && o.episodePoster.trim()
          ? o.episodePoster.trim()
          : typeof o.showpic === "string" && o.showpic.trim()
            ? o.showpic.trim()
            : "";
      const poster = rawPoster
        ? /^https?:\/\//i.test(rawPoster)
          ? rawPoster
          : POSTER_BASE + rawPoster.replace(/^\/+/, "")
        : undefined;
      return {
        title: o.showname ?? "",
        description: o.description ?? "",
        startMs: Number(o.startEpoch ?? 0),
        stopMs: Number(o.endEpoch ?? 0),
        srno: o.srno != null ? String(o.srno) : undefined,
        showId: o.showId ?? undefined,
        showtime: o.showtime ?? undefined,
        catchup: !!o.isCatchupAvailable,
        poster,
        episodeNum: Number(o.episode_num) > 0 ? Number(o.episode_num) : undefined,
        rating: typeof o.pcr === "string" && o.pcr.trim() ? o.pcr.trim() : undefined,
      };
    })
    .filter((p: EpgProgram) => p.title && p.startMs > 0 && p.stopMs > 0);
}

function dedupeAndSort(parts: EpgProgram[][]): EpgProgram[] {
  const seen = new Set<string>();
  return parts
    .flat()
    .filter((p) => {
      const k = `${p.startMs}|${p.title}`;
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    })
    .sort((a, b) => a.startMs - b.startMs);
}

/**
 * Native Jio EPG for one channel.
 * - Uses `jiotv.data.cdn.jio.com` first with `jiotvapi.cdn.jio.com` fallback.
 * - Cache keys include today's IST date so schedules roll over automatically every day.
 * - When `opts.date` (YYYY-MM-DD) is passed, fetches the matching day offset window and filters strictly to that date.
 */
export async function getNativeEpg(
  channelId: string,
  opts: { fullCatchup?: boolean; date?: string } = {}
): Promise<EpgProgram[]> {
  const now = Date.now();
  const todayKey = getTodayDateKey(now);

  if (opts.date) {
    const cacheKey = `${channelId}:${todayKey}:date:${opts.date}`;
    const c = cache.get(cacheKey);
    if (c && now - c.at < TTL_MS) return c.programs;

    const targetOffset = dateKeyToDayOffset(opts.date, now);
    if (targetOffset < -7 || targetOffset > 2) {
      return [];
    }
    const candidateOffsets = Array.from(
      new Set([targetOffset - 1, targetOffset, targetOffset + 1].filter((o) => o >= -7 && o <= 2))
    );
    const parts = await Promise.all(candidateOffsets.map((o) => fetchOffset(channelId, o)));
    const programs = filterProgramsByDate(dedupeAndSort(parts), opts.date);
    cache.set(cacheKey, { at: now, programs });
    return programs;
  }

  const cacheKey = `${channelId}:${todayKey}:${opts.fullCatchup ? "full" : "def"}`;
  const c = cache.get(cacheKey);
  if (c && now - c.at < TTL_MS) return c.programs;

  const offsets = opts.fullCatchup ? FULL_CATCHUP_OFFSETS : DEFAULT_OFFSETS;
  const parts = await Promise.all(offsets.map((o) => fetchOffset(channelId, o)));
  const past = opts.fullCatchup ? now - 8 * 24 * 3600_000 : now - 52 * 3600_000;
  const future = now + 36 * 3600_000;
  const programs = dedupeAndSort(parts).filter((p) => p.stopMs > past && p.startMs < future);

  cache.set(cacheKey, { at: now, programs });
  return programs;
}

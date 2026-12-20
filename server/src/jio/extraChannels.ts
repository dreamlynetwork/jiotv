import fs from "node:fs";
import path from "node:path";
import { config } from "../config";
import { invalidateChannelsCache, type Channel } from "./channels";
import { loadCustomPlaylistTexts, refreshCustomPlaylists } from "./customPlaylists";
import {
  buildExtraChannelMap,
  clearKeyToShakaDrm,
  extraMapToChannels,
  isTokenExpired,
  LIVE_COOKIE_URL,
  parseLiveTokensJson,
  REXZ_M3U_URL,
  SONY_M3U_URL,
  TAMIL_LOCAL_PLAYLISTS,
  tokenFits,
  ZEE_M3U_URL,
  type ExtraChannel,
} from "./extraCatalog";

export { clearKeyToShakaDrm, isTokenExpired, tokenFits, type ExtraChannel };

// v10: adds Tamil Local TV M3U playlists (Ashoka Digital TV, Madurai IP TV, Jayam OTT, Joshua OTT, Vinayaga OTT).
const CACHE_FILE_NAME = "extra_channels_cache_v10.json";
const COOKIE_CACHE_FILE_NAME = "extra_cookies_cache.json";

// In-memory channel cache
let extraChannelsMap: Map<string, ExtraChannel> = new Map();
let liveCookiesMap: Map<string, { streamUrl: string; cookie: string; expSec: number }> = new Map();
let lastLoadedAt = 0;
let refreshTimer: NodeJS.Timeout | null = null;
let inflightUpdate: Promise<void> | null = null;

export async function fetchLiveTokens(): Promise<number> {
  let rawJson = "";
  try {
    const res = await fetch(LIVE_COOKIE_URL, {
      headers: { "User-Agent": "Mozilla/5.0" },
      signal: AbortSignal.timeout(10_000),
    });
    if (res.ok) {
      rawJson = await res.text();
      try {
        const p = path.join(config.dataDir, COOKIE_CACHE_FILE_NAME);
        fs.writeFileSync(p, rawJson, "utf8");
      } catch {
        // ignore disk write error
      }
    }
  } catch {
    // try disk cache
    try {
      const p = path.join(config.dataDir, COOKIE_CACHE_FILE_NAME);
      if (fs.existsSync(p)) rawJson = fs.readFileSync(p, "utf8");
    } catch {
      // ignore
    }
  }

  if (!rawJson) return 0;

  let count = 0;
  const parsed = parseLiveTokensJson(rawJson);
  for (const [cid, info] of parsed) {
    liveCookiesMap.set(cid, info);
    const existing = extraChannelsMap.get(cid);
    if (existing && tokenFits(existing, info.streamUrl)) {
      existing.streamUrl = info.streamUrl;
      existing.cookie = info.cookie;
      count++;
    }
  }
  return count;
}

export async function loadExtraChannels(force = false): Promise<void> {
  if (inflightUpdate) return inflightUpdate;
  if (!force && extraChannelsMap.size > 0 && Date.now() - lastLoadedAt < 3600_000) {
    return;
  }

  inflightUpdate = (async () => {
    const fetchText = async (url: string) => {
      try {
        const res = await fetch(url, { signal: AbortSignal.timeout(12_000) });
        return res.ok ? await res.text() : "";
      } catch {
        return "";
      }
    };

    // 1. Fetch remote playlists in parallel with fallback
    const [zeeM3uText, rexzM3uText, sonyM3uText, ...tamilLocalTexts] = await Promise.all([
      fetchText(ZEE_M3U_URL),
      fetchText(REXZ_M3U_URL),
      fetchText(SONY_M3U_URL),
      ...TAMIL_LOCAL_PLAYLISTS.map((p) => fetchText(p.url)),
    ]);

    const localPayloads = TAMIL_LOCAL_PLAYLISTS.map((p, idx) => ({
      text: tamilLocalTexts[idx] ?? "",
      group: p.group,
      language: p.language,
    }));

    const customTexts = loadCustomPlaylistTexts();
    extraChannelsMap = buildExtraChannelMap(
      [...customTexts, rexzM3uText, zeeM3uText, sonyM3uText],
      localPayloads
    );
    lastLoadedAt = Date.now();
    invalidateChannelsCache();

    // Fetch live tokens to ensure all streams have fresh cookies
    await fetchLiveTokens();

    // Apply tokens only when the token matches the channel's own MPD stream
    for (const [cid, info] of liveCookiesMap) {
      const ch = extraChannelsMap.get(cid);
      if (ch && tokenFits(ch, info.streamUrl)) {
        ch.streamUrl = info.streamUrl;
        ch.cookie = info.cookie;
      }
    }

    // Persist to disk cache
    try {
      const p = path.join(config.dataDir, CACHE_FILE_NAME);
      const serialized = Array.from(new Set(extraChannelsMap.values()));
      fs.writeFileSync(p, JSON.stringify(serialized), "utf8");
    } catch {
      // ignore disk write error
    }
  })().finally(() => {
    inflightUpdate = null;
  });

  return inflightUpdate;
}

export function initExtraChannels(): void {
  // Try loading from disk cache first for fast 0ms startup
  try {
    const p = path.join(config.dataDir, CACHE_FILE_NAME);
    if (fs.existsSync(p)) {
      const items = JSON.parse(fs.readFileSync(p, "utf8")) as ExtraChannel[];
      for (const ch of items) {
        extraChannelsMap.set(String(ch.channelNumber), ch);
        extraChannelsMap.set(`zee_${ch.channelNumber}`, ch);
      }
      lastLoadedAt = Date.now();
    }
  } catch {
    // ignore
  }

  if (extraChannelsMap.size === 0) {
    extraChannelsMap = buildExtraChannelMap();
  }

  // Trigger background network update
  void loadExtraChannels(true);

  // Background recurring scheduler: refresh playlists every 2 hours, cookies every 15 minutes
  if (!refreshTimer) {
    refreshTimer = setInterval(() => {
      void fetchLiveTokens();
      if (Date.now() - lastLoadedAt > 2 * 3600_000) {
        void refreshCustomPlaylists()
          .catch(() => {})
          .finally(() => {
            void loadExtraChannels(true);
          });
      }
    }, 15 * 60 * 1000);
    refreshTimer.unref();
  }
}

export function stopExtraChannelsScheduler(): void {
  if (refreshTimer) {
    clearInterval(refreshTimer);
    refreshTimer = null;
  }
}

export function isExtraChannel(channelId: string): boolean {
  const cleanId = channelId.replace(/^zee_/, "");
  return extraChannelsMap.has(channelId) || extraChannelsMap.has(cleanId);
}

export function getExtraChannelSync(channelId: string): ExtraChannel | undefined {
  const cleanId = channelId.replace(/^zee_/, "");
  return extraChannelsMap.get(channelId) || extraChannelsMap.get(cleanId);
}

export async function getExtraChannel(channelId: string): Promise<ExtraChannel | undefined> {
  const cleanId = channelId.replace(/^zee_/, "");
  let ch = extraChannelsMap.get(channelId) || extraChannelsMap.get(cleanId);
  if (!ch) {
    await loadExtraChannels(true);
    ch = extraChannelsMap.get(channelId) || extraChannelsMap.get(cleanId);
  }
  if (!ch) return undefined;

  // On-demand token freshness check
  if (isTokenExpired(ch.streamUrl, ch.cookie)) {
    await fetchLiveTokens();
    const live = liveCookiesMap.get(String(ch.channelNumber)) || liveCookiesMap.get(cleanId);
    if (live && tokenFits(ch, live.streamUrl)) {
      ch.streamUrl = live.streamUrl;
      ch.cookie = live.cookie;
    }
  }

  return ch;
}

export async function getExtraChannels(): Promise<Channel[]> {
  if (extraChannelsMap.size === 0) {
    initExtraChannels();
  }
  return extraMapToChannels(extraChannelsMap);
}

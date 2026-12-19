import zlib from "node:zlib";
import { promisify } from "node:util";
import type { EpgProgram } from "./epg";
import { assertSafeExternalUrl } from "../util/safeUrl";
import { parseXmltvText, XMLTV_REFRESH_INTERVAL_MS } from "./xmltvParser";

const gunzipAsync = promisify(zlib.gunzip);

/**
 * Optional XMLTV EPG source. Downloads an .xml or .xml.gz guide, parses <programme> elements within a
 * time window, and maps them by the `channel` attribute (which for JioTV XMLTV = the Jio channel_id).
 * Used when the EPG mode is "xmltv"; otherwise the native per-channel Jio EPG is used.
 */

let cache = new Map<string, EpgProgram[]>();
let rawXmlText = "";
let cachedUrl = "";
let lastSync = 0;
let lastAttempt = 0;
let status: "idle" | "downloading" | "parsing" | "ok" | string = "idle";
let inflight: Promise<void> | null = null;
let inflightUrl = "";
let inflightToken: symbol | null = null;
let refreshTimer: NodeJS.Timeout | null = null;

export async function refreshXmltv(url: string): Promise<void> {
  const cleanUrl = url.trim();
  if (!cleanUrl) throw new Error("XMLTV URL is empty");
  if (inflight && inflightUrl === cleanUrl) return inflight;

  const token = Symbol();
  inflightToken = token;
  inflightUrl = cleanUrl;
  const task = (async () => {
    status = "downloading";
    lastAttempt = Date.now();
    try {
      const safeUrl = assertSafeExternalUrl(cleanUrl).toString();
      const res = await fetch(safeUrl, {
        headers: { "User-Agent": "Mozilla/5.0" },
        cache: "no-store",
        signal: AbortSignal.timeout(120_000),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      let buf = Buffer.from(await res.arrayBuffer());
      if (buf.length >= 2 && buf[0] === 0x1f && buf[1] === 0x8b) buf = Buffer.from(await gunzipAsync(buf)); // gzip magic bytes
      const text = buf.toString("utf8");

      status = "parsing";
      const map = parseXmltvText(text);
      cache = map;
      rawXmlText = text;
      cachedUrl = cleanUrl;
      lastSync = Date.now();
      status = "ok";
    } catch (e) {
      status = `error: ${(e as Error).message}`;
      throw e;
    } finally {
      if (inflightToken === token) {
        inflight = null;
        inflightUrl = "";
        inflightToken = null;
      }
    }
  })();

  inflight = task;
  return task;
}

/**
 * Ensures the cached XMLTV data matches `url` and is fresh. If stale, either awaits a refresh
 * (default) or refreshes in the background when `backgroundIfCached` is set and cached data exists.
 */
export async function ensureXmltvFresh(
  url: string,
  opts?: { maxAgeMs?: number; backgroundIfCached?: boolean }
): Promise<void> {
  const cleanUrl = url.trim();
  if (!cleanUrl) return;
  const maxAgeMs = opts?.maxAgeMs ?? XMLTV_REFRESH_INTERVAL_MS;
  const urlChanged = cachedUrl !== cleanUrl;
  const stale = Date.now() - lastSync >= maxAgeMs;

  if (!urlChanged && lastSync > 0 && !stale) return;

  if (!urlChanged && opts?.backgroundIfCached && rawXmlText) {
    // Avoid hammering a failing URL on every channel click while respecting shorter refresh intervals.
    const retryDelay = Math.min(5 * 60_000, Math.max(60_000, maxAgeMs));
    if (Date.now() - lastAttempt >= retryDelay) {
      void refreshXmltv(cleanUrl).catch(() => {});
    }
    return;
  }

  await refreshXmltv(cleanUrl);
}

/** Returns the cached raw XMLTV document for external players, auto-refreshing when stale or URL changed. */
export async function getXmltvRaw(url: string, maxAgeMs?: number): Promise<string> {
  await ensureXmltvFresh(url, maxAgeMs !== undefined ? { maxAgeMs } : undefined);
  return rawXmlText;
}

export function getXmltvEpg(channelId: string): EpgProgram[] {
  return cache.get(channelId) ?? [];
}

export function xmltvStatus() {
  return { status, lastSync, channels: cache.size };
}

/**
 * Starts the automatic XMLTV refresh scheduler. Immediately syncs at boot if `mode === "xmltv"`,
 * and checks every minute so configured refresh intervals (1 min to 24 h) fire on time without
 * delaying new URL changes.
 */
export function startXmltvScheduler(
  getConfig: () => { mode: "native" | "xmltv"; url: string; refreshMinutes?: number }
): void {
  const tick = () => {
    const cfg = getConfig();
    if (cfg.mode !== "xmltv" || !cfg.url.trim()) return;
    const cleanUrl = cfg.url.trim();
    const intervalMs = cfg.refreshMinutes ? Math.max(60_000, cfg.refreshMinutes * 60_000) : XMLTV_REFRESH_INTERVAL_MS;
    const urlChanged = cachedUrl !== cleanUrl;
    const stale = lastSync === 0 || Date.now() - lastSync >= intervalMs;
    const retryDue = Date.now() - lastAttempt >= Math.min(5 * 60_000, intervalMs);
    if (urlChanged || (stale && (lastSync === 0 || retryDue))) {
      void refreshXmltv(cleanUrl).catch((err) => {
        console.warn("[epg] automatic XMLTV refresh failed:", (err as Error).message);
      });
    }
  };

  tick();
  if (!refreshTimer) {
    refreshTimer = setInterval(tick, 60_000);
    refreshTimer.unref();
  }
}

export function stopXmltvScheduler(): void {
  if (refreshTimer) {
    clearInterval(refreshTimer);
    refreshTimer = null;
  }
}

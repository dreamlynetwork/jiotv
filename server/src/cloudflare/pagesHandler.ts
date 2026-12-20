import {
  buildExtraChannelMap,
  extraMapToChannels,
  isTokenExpired,
  LIVE_COOKIE_URL,
  parseLiveTokensJson,
  REXZ_M3U_URL,
  SONY_M3U_URL,
  TAMIL_LOCAL_PLAYLISTS,
  tokenFits,
  ZEE_M3U_URL,
  type Channel,
  type EpgProgram,
  type ExtraChannel,
} from "../jio/extraCatalog";
import { fetchAllJioChannels } from "../jio/jioCatalog";
import {
  decodeXmltvPayload,
  DEFAULT_XMLTV_REFRESH_MINUTES,
  normalizeXmltvRefreshMinutes,
  parseXmltvText,
  XMLTV_REFRESH_INTERVAL_MS,
} from "../jio/xmltvParser";
import { isCloudFrontGeoBlock, isJioUpstream, rewriteManifest, rewriteMpdForPlayer } from "../proxy/manifestUtils";
import { assertSafeExternalUrl } from "../util/safeUrl";
import {
  dateKeyToDayOffset,
  EPG_TIMEZONE,
  filterProgramsByDate,
  getTodayDateKey,
  isValidDateKey,
  isValidEpgChannelId,
  pickCurrentAndNext,
} from "../jio/epgHelpers";

export interface PagesEnv {
  BACKEND_URL?: string;
}

const POSTER_BASE = "https://jiotv.catchup.cdn.jio.com/dare_images/shows/";
const DEFAULT_EPG_URL = "https://avkb.short.gy/epg.xml.gz";
const PLAYLIST_TTL_MS = 3600_000;
const JIO_RETRY_TTL_MS = 5 * 60_000;
const COOKIE_TTL_MS = 15 * 60_000;
const EPG_TTL_MS = 15 * 60_000;
const EPG_MAX_CACHE = 200;

let cachedMap: Map<string, ExtraChannel> | null = null;
let cachedAt = 0;
let cachedJioMap: Map<number, Channel> | null = null;
let cachedJioAt = 0;
let cachedJioHasData = false;
let inflightJioCatalog: Promise<Map<number, Channel>> | null = null;
let liveCookies = new Map<string, { streamUrl: string; cookie: string; expSec: number }>();
let cookiesAt = 0;
let inflightCatalog: Promise<Map<string, ExtraChannel>> | null = null;

const epgCache = new Map<string, { at: number; programs: EpgProgram[] }>();
const xmltvState: {
  url: string;
  rawText: string;
  map: Map<string, EpgProgram[]>;
  lastSync: number;
  lastAttempt: number;
  status: string;
  inflight: Promise<void> | null;
  inflightUrl: string;
  inflightToken: symbol | null;
} = {
  url: "",
  rawText: "",
  map: new Map(),
  lastSync: 0,
  lastAttempt: 0,
  status: "idle",
  inflight: null,
  inflightUrl: "",
  inflightToken: null,
};

function json(data: unknown, status = 200, extraHeaders?: Record<string, string>): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
      ...extraHeaders,
    },
  });
}

function parseCookies(header: string | null): Record<string, string> {
  const out: Record<string, string> = {};
  if (!header) return out;
  for (const part of header.split(";")) {
    const eq = part.indexOf("=");
    if (eq <= 0) continue;
    const k = part.slice(0, eq).trim();
    const v = part.slice(eq + 1).trim();
    if (k) out[k] = v;
  }
  return out;
}

function readFavs(request: Request): Set<string> {
  const raw = parseCookies(request.headers.get("cookie")).jtv_favs;
  if (!raw) return new Set();
  try {
    const decoded = JSON.parse(decodeURIComponent(raw));
    if (!Array.isArray(decoded)) return new Set();
    return new Set(
      decoded.filter((x): x is string => typeof x === "string" && /^[A-Za-z0-9._-]{1,64}$/.test(x)).slice(0, 500)
    );
  } catch {
    return new Set();
  }
}

function favSetCookieHeader(favs: Set<string>, isHttps: boolean): string {
  const val = encodeURIComponent(JSON.stringify([...favs].slice(0, 500)));
  const attrs = [`jtv_favs=${val}`, "Path=/", "Max-Age=31536000", "SameSite=Lax"];
  if (isHttps) attrs.push("Secure", "Partitioned");
  return attrs.join("; ");
}

function readEpgConfig(request: Request): { mode: "native" | "xmltv"; url: string; refreshMinutes: number } {
  const raw = parseCookies(request.headers.get("cookie")).jtv_epg_cfg;
  if (!raw) return { mode: "native", url: DEFAULT_EPG_URL, refreshMinutes: DEFAULT_XMLTV_REFRESH_MINUTES };
  try {
    const parsed = JSON.parse(decodeURIComponent(raw)) as { mode?: unknown; url?: unknown; refreshMinutes?: unknown };
    const mode = parsed.mode === "xmltv" ? "xmltv" : "native";
    const url = typeof parsed.url === "string" && parsed.url.trim() ? parsed.url.trim() : DEFAULT_EPG_URL;
    return { mode, url, refreshMinutes: normalizeXmltvRefreshMinutes(parsed.refreshMinutes) };
  } catch {
    return { mode: "native", url: DEFAULT_EPG_URL, refreshMinutes: DEFAULT_XMLTV_REFRESH_MINUTES };
  }
}

function epgSetCookieHeader(cfg: { mode: "native" | "xmltv"; url: string; refreshMinutes: number }, isHttps: boolean): string {
  const val = encodeURIComponent(JSON.stringify(cfg));
  const attrs = [`jtv_epg_cfg=${val}`, "Path=/", "Max-Age=31536000", "SameSite=Lax"];
  if (isHttps) attrs.push("Secure", "Partitioned");
  return attrs.join("; ");
}

async function refreshPagesXmltv(url: string): Promise<void> {
  const cleanUrl = url.trim();
  if (!cleanUrl) throw new Error("XMLTV URL is empty");
  if (xmltvState.inflight && xmltvState.inflightUrl === cleanUrl) return xmltvState.inflight;

  const token = Symbol();
  xmltvState.inflightToken = token;
  xmltvState.inflightUrl = cleanUrl;
  const task = (async () => {
    xmltvState.status = "downloading";
    xmltvState.lastAttempt = Date.now();
    try {
      const safeUrl = assertSafeExternalUrl(cleanUrl).toString();
      const res = await fetch(safeUrl, {
        headers: { "User-Agent": "Mozilla/5.0" },
        cache: "no-store",
        signal: AbortSignal.timeout(45_000),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const text = await decodeXmltvPayload(await res.arrayBuffer());
      xmltvState.status = "parsing";
      xmltvState.map = parseXmltvText(text);
      xmltvState.rawText = text;
      xmltvState.url = cleanUrl;
      xmltvState.lastSync = Date.now();
      xmltvState.status = "ok";
    } catch (e) {
      xmltvState.status = `error: ${(e as Error).message}`;
      throw e;
    } finally {
      if (xmltvState.inflightToken === token) {
        xmltvState.inflight = null;
        xmltvState.inflightUrl = "";
        xmltvState.inflightToken = null;
      }
    }
  })();

  xmltvState.inflight = task;
  return task;
}

async function ensurePagesXmltvFresh(
  url: string,
  backgroundIfCached = false,
  maxAgeMs = XMLTV_REFRESH_INTERVAL_MS
): Promise<void> {
  const cleanUrl = url.trim();
  if (!cleanUrl) return;
  const urlChanged = xmltvState.url !== cleanUrl;
  const stale = Date.now() - xmltvState.lastSync >= maxAgeMs;
  if (!urlChanged && xmltvState.lastSync > 0 && !stale) return;
  if (!urlChanged && backgroundIfCached && xmltvState.rawText) {
    const retryDelay = Math.min(5 * 60_000, Math.max(60_000, maxAgeMs));
    if (Date.now() - xmltvState.lastAttempt >= retryDelay) {
      void refreshPagesXmltv(cleanUrl).catch(() => {});
    }
    return;
  }
  await refreshPagesXmltv(cleanUrl);
}

async function refreshLiveTokens(map: Map<string, ExtraChannel>): Promise<void> {
  try {
    const res = await fetch(LIVE_COOKIE_URL, {
      headers: { "User-Agent": "Mozilla/5.0" },
      signal: AbortSignal.timeout(8_000),
    });
    if (!res.ok) return;
    const text = await res.text();
    const parsed = parseLiveTokensJson(text);
    if (parsed.size > 0) {
      liveCookies = parsed;
      cookiesAt = Date.now();
      for (const [cid, info] of liveCookies) {
        const ch = map.get(cid);
        if (ch && tokenFits(ch, info.streamUrl)) {
          ch.streamUrl = info.streamUrl;
          ch.cookie = info.cookie;
        }
      }
    }
  } catch {
    // retain existing tokens
  }
}

async function getExtraMap(force = false): Promise<Map<string, ExtraChannel>> {
  const now = Date.now();
  if (!force && cachedMap && now - cachedAt < PLAYLIST_TTL_MS) {
    if (now - cookiesAt >= COOKIE_TTL_MS) {
      await refreshLiveTokens(cachedMap);
    }
    return cachedMap;
  }
  if (inflightCatalog) return inflightCatalog;

  inflightCatalog = (async () => {
    const fetchText = async (url: string) => {
      try {
        const res = await fetch(url, { signal: AbortSignal.timeout(8_000) });
        return res.ok ? await res.text() : "";
      } catch {
        return "";
      }
    };
    const [zeeText, rexzText, sonyText, ...tamilLocalTexts] = await Promise.all([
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
    const map = buildExtraChannelMap([rexzText, zeeText, sonyText], localPayloads);
    await refreshLiveTokens(map);
    cachedMap = map;
    cachedAt = Date.now();
    return map;
  })().finally(() => {
    inflightCatalog = null;
  });

  return inflightCatalog;
}

async function getJioCatalogMap(): Promise<Map<number, Channel>> {
  const now = Date.now();
  const ttl = cachedJioHasData ? PLAYLIST_TTL_MS : JIO_RETRY_TTL_MS;
  if (cachedJioMap && now - cachedJioAt < ttl) {
    return cachedJioMap;
  }
  if (inflightJioCatalog) return inflightJioCatalog;

  inflightJioCatalog = (async () => {
    const { channels, hasJioData } = await fetchAllJioChannels({ timeoutMs: 8_000 });
    if (hasJioData || !cachedJioMap) {
      cachedJioMap = channels;
      cachedJioHasData = hasJioData;
      cachedJioAt = Date.now();
    } else {
      // Preserve last known Jio catalog and retry after JIO_RETRY_TTL_MS
      cachedJioHasData = false;
      cachedJioAt = Date.now();
    }
    return cachedJioMap;
  })().finally(() => {
    inflightJioCatalog = null;
  });
  return inflightJioCatalog;
}

async function getAllPagesChannels(): Promise<Channel[]> {
  const [jioMap, extraMap] = await Promise.all([getJioCatalogMap(), getExtraMap()]);
  const merged = new Map<number, Channel>(jioMap);
  for (const ch of extraMapToChannels(extraMap)) {
    merged.set(ch.channelNumber, ch);
  }
  return [...merged.values()].sort((a, b) => a.channelNumber - b.channelNumber);
}

async function lookupChannel(id: string): Promise<ExtraChannel | undefined> {
  const cleanId = id.replace(/^(hd|m3u)\./, "").replace(/^zee_/, "");
  const map = await getExtraMap();
  const ch = map.get(id) ?? map.get(cleanId);
  if (!ch) return undefined;
  if (isTokenExpired(ch.streamUrl, ch.cookie)) {
    await refreshLiveTokens(map);
  }
  return ch;
}

async function fetchJioEpg(channelId: string, date?: string): Promise<EpgProgram[]> {
  const now = Date.now();
  const todayKey = getTodayDateKey(now);
  const cacheKey = date ? `${channelId}:${todayKey}:date:${date}` : `${channelId}:${todayKey}:def`;
  const cached = epgCache.get(cacheKey);
  if (cached && now - cached.at < EPG_TTL_MS) return cached.programs;

  let offsets = [-1, 0, 1];
  if (date) {
    const targetOffset = dateKeyToDayOffset(date, now);
    if (targetOffset < -7 || targetOffset > 2) return [];
    offsets = Array.from(
      new Set([targetOffset - 1, targetOffset, targetOffset + 1].filter((o) => o >= -7 && o <= 2))
    );
  }

  const fetchOne = async (offset: number): Promise<EpgProgram[]> => {
    const query = `?offset=${offset}&channel_id=${encodeURIComponent(channelId)}&langId=6`;
    const headers = {
      "User-Agent": "okhttp/4.12.0",
      appname: "RJIL_JioTV",
      os: "android",
      devicetype: "phone",
    };
    const endpoints = [
      "https://jiotv.data.cdn.jio.com/apis/v1.3/getepg/get/",
      "https://jiotvapi.cdn.jio.com/apis/v1.3/getepg/get",
    ];
    let epgList: any[] = [];
    for (const base of endpoints) {
      try {
        const res = await fetch(`${base}${query}`, {
          headers,
          signal: AbortSignal.timeout(8_000),
        });
        if (!res.ok) continue;
        const data = (await res.json()) as any;
        if (Array.isArray(data.epg) && data.epg.length > 0) {
          epgList = data.epg;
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
  };

  const parts = await Promise.all(offsets.map(fetchOne));
  const seen = new Set<string>();
  const deduped = parts
    .flat()
    .filter((p) => {
      const k = `${p.startMs}|${p.title}`;
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    })
    .sort((a, b) => a.startMs - b.startMs);

  const programs = date
    ? filterProgramsByDate(deduped, date)
    : deduped.filter((p) => p.stopMs > now - 36 * 3600_000 && p.startMs < now + 36 * 3600_000);

  if (epgCache.size >= EPG_MAX_CACHE) {
    const oldest = epgCache.keys().next().value;
    if (oldest) epgCache.delete(oldest);
  }
  epgCache.set(cacheKey, { at: now, programs });
  return programs;
}

async function fetchAllowedUpstream(url: string, headers: Record<string, string>, hops = 3): Promise<Response> {
  if (!isJioUpstream(url)) {
    throw new Error("Refusing to fetch an untrusted URL through the stream proxy");
  }
  const res = await fetch(url, {
    headers,
    redirect: "manual",
    signal: AbortSignal.timeout(15_000),
  });
  const loc = res.headers.get("location");
  if (res.status >= 300 && res.status < 400 && loc && hops > 0) {
    return fetchAllowedUpstream(new URL(loc, url).toString(), headers, hops - 1);
  }
  return res;
}

function buildChannelHeaders(ch: ExtraChannel, rangeHeader: string | null): Record<string, string> {
  const headers: Record<string, string> = {};
  if (ch.userAgent) headers["User-Agent"] = ch.userAgent;
  if (ch.referer) headers["Referer"] = ch.referer;
  if (ch.origin) headers["Origin"] = ch.origin;
  if (ch.cookie) headers["Cookie"] = ch.cookie;
  if (rangeHeader) headers["Range"] = rangeHeader;
  return headers;
}

async function proxyStreamResponse(
  cid: string,
  targetUrl: string,
  segPrefix: string,
  rangeHeader: string | null,
  externalMpd = false
): Promise<Response> {
  const ch = await lookupChannel(cid);
  if (!ch) return json({ error: "Channel requires a Jio backend server (configure BACKEND_URL)." }, 502);
  if (!isJioUpstream(targetUrl)) return json({ error: "Refusing to fetch an untrusted URL" }, 502);

  const isManifestUrl = /\.(mpd|m3u8)(\?|$)/i.test(targetUrl);
  const upstream = await fetchAllowedUpstream(
    targetUrl,
    buildChannelHeaders(ch, isManifestUrl ? null : rangeHeader)
  );
  const contentType = upstream.headers.get("content-type") ?? "";
  const ctLower = contentType.toLowerCase();
  const looksManifest =
    isManifestUrl ||
    ctLower.includes("mpegurl") ||
    ctLower.includes("dash+xml");

  const securityHeaders = {
    "x-content-type-options": "nosniff",
    "content-security-policy": "sandbox",
  };

  if (looksManifest) {
    if (!upstream.ok) {
      const errBody = await upstream.text();
      if (isCloudFrontGeoBlock(upstream.status, errBody)) {
        return new Response("CloudFront geo-blocked this stream outside India (HTTP 403).", {
          status: upstream.status,
          headers: {
            "content-type": "text/plain; charset=utf-8",
            "x-geo-blocked": "1",
            ...securityHeaders,
          },
        });
      }
      return new Response(errBody, {
        status: upstream.status,
        headers: {
          "content-type": contentType || "text/plain; charset=utf-8",
          ...securityHeaders,
        },
      });
    }
    const text = await upstream.text();
    const baseManifestUrl = upstream.url || targetUrl;
    const isMpdBody = ctLower.includes("dash+xml") || text.trimStart().startsWith("<");
    const rewritten = externalMpd && isMpdBody
      ? rewriteMpdForPlayer(text, baseManifestUrl, segPrefix)
      : rewriteManifest(text, contentType, baseManifestUrl, segPrefix);
    return new Response(rewritten ?? text, {
      status: 200,
      headers: {
        "content-type": contentType || (isMpdBody ? "application/dash+xml" : "application/vnd.apple.mpegurl"),
        "cache-control": "no-store",
        ...securityHeaders,
      },
    });
  }

  const outHeaders = new Headers(securityHeaders);
  for (const h of ["content-type", "content-length", "accept-ranges", "content-range"]) {
    const v = upstream.headers.get(h);
    if (v) outHeaders.set(h, v);
  }
  return new Response(upstream.body, {
    status: upstream.status,
    headers: outHeaders,
  });
}

async function proxyToBackend(request: Request, backendBase: string): Promise<Response> {
  let targetOrigin: URL;
  try {
    targetOrigin = new URL(backendBase.trim());
    if (targetOrigin.protocol !== "http:" && targetOrigin.protocol !== "https:") {
      return json({ error: "Invalid BACKEND_URL configuration" }, 502);
    }
  } catch {
    return json({ error: "Invalid BACKEND_URL configuration" }, 502);
  }

  const reqUrl = new URL(request.url);
  const basePath = targetOrigin.pathname.replace(/\/+$/, "");
  const dest = new URL(`${targetOrigin.origin}${basePath}${reqUrl.pathname}${reqUrl.search}`);

  const headers = new Headers(request.headers);
  headers.delete("host");
  const init: RequestInit = {
    method: request.method,
    headers,
    redirect: "manual",
  };
  if (request.method !== "GET" && request.method !== "HEAD") {
    init.body = await request.arrayBuffer();
  }
  const upstream = await fetch(dest.toString(), init);
  const outHeaders = new Headers(upstream.headers);
  if (reqUrl.pathname === "/api/proxy") {
    outHeaders.set("x-content-type-options", "nosniff");
    outHeaders.set("content-security-policy", "sandbox");
  }
  return new Response(upstream.body, { status: upstream.status, headers: outHeaders });
}

function buildM3uPlaylist(channels: ReturnType<typeof extraMapToChannels>, extraMap: Map<string, ExtraChannel>, origin: string, url: URL): string {
  const langParam = (url.searchParams.get("lang") ?? "")
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
  const groupParam = (url.searchParams.get("group") ?? "")
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
  const hideDrm = url.searchParams.get("drm") === "hide";
  const includeEpg = url.searchParams.get("epg") === "1" || url.searchParams.get("epg") === "true";

  const lines = [includeEpg ? `#EXTM3U url-tvg="${origin}/epg.xml" x-tvg-url="${origin}/epg.xml"` : "#EXTM3U"];
  for (const ch of channels) {
    if (langParam.length && !langParam.includes(ch.language.toLowerCase())) continue;
    if (groupParam.length && !groupParam.includes(ch.group.toLowerCase())) continue;
    if (hideDrm && ch.isDrm) continue;
    const raw = extraMap.get(ch.id);
    lines.push(
      `#EXTINF:-1 tvg-id="${ch.id}" tvg-name="${ch.name.replace(/"/g, "'")}" tvg-logo="${ch.logoUrl}" group-title="${ch.group.replace(/"/g, "'")}" tvg-language="${ch.language}",${ch.name}`
    );
    if (raw?.isMpd && raw.licenseKey) {
      lines.push("#KODIPROP:inputstream=inputstream.adaptive");
      lines.push("#KODIPROP:inputstream.adaptive.manifest_type=mpd");
      lines.push("#KODIPROP:inputstream.adaptive.license_type=clearkey");
      lines.push(`#KODIPROP:inputstream.adaptive.license_key=${raw.licenseKey}`);
    }
    const ext = raw?.isMpd ? "mpd" : "m3u8";
    lines.push(`${origin}/live/${encodeURIComponent(ch.id)}.${ext}`);
  }
  return lines.join("\n") + "\n";
}

/**
 * Handles API, playlist, and stream-proxy requests on Cloudflare Pages.
 * Forwards to `env.BACKEND_URL` when set, otherwise serves standalone channels, EPG, and proxy streams.
 */
export async function handlePagesRequest(request: Request, env: PagesEnv = {}): Promise<Response> {
  if (env.BACKEND_URL?.trim()) {
    return proxyToBackend(request, env.BACKEND_URL);
  }

  const url = new URL(request.url);
  const pathname = url.pathname;
  const method = request.method.toUpperCase();
  const isHttps = url.protocol === "https:";

  if (pathname === "/jtv-server") {
    return json({ ok: true, mode: "cloudflare-pages", version: "1.5.7" });
  }

  if (pathname === "/api/setup/state") {
    return json({ needsSetup: false, authEnabled: false, standalone: true });
  }
  if (pathname === "/api/status") {
    return json({ ok: true, hasCredentials: false, standalone: true });
  }
  if (pathname === "/api/health") {
    const cfg = readEpgConfig(request);
    const now = Date.now();
    return json({
      ok: true,
      status: "ok",
      timestamp: now,
      date: getTodayDateKey(now),
      timezone: EPG_TIMEZONE,
      standalone: true,
      epg: {
        mode: cfg.mode,
        status: xmltvState.status,
        lastSync: xmltvState.lastSync,
        channels: xmltvState.map.size,
      },
    });
  }
  if (pathname === "/api/admin/status") {
    return json({
      loggedIn: false,
      mobile: "",
      updatedAt: 0,
      crmid: "",
      userId: "",
      uniqueId: "",
      deviceId: "",
      hasRefreshToken: false,
    });
  }
  if (pathname === "/api/admin/codes") {
    return json({ codes: [] });
  }
  if (pathname === "/api/admin/reports") {
    return json({ reports: [] });
  }
  if (pathname === "/api/admin/https") {
    return json({ httpsPort: 443, hasCert: true });
  }
  if (pathname === "/api/admin/epg" && method === "GET") {
    const cfg = readEpgConfig(request);
    const maxAgeMs = cfg.refreshMinutes * 60_000;
    if (
      cfg.mode === "xmltv" &&
      cfg.url &&
      (xmltvState.url !== cfg.url || xmltvState.lastSync === 0 || Date.now() - xmltvState.lastSync >= maxAgeMs)
    ) {
      void refreshPagesXmltv(cfg.url).catch(() => {});
    }
    return json({
      mode: cfg.mode,
      url: cfg.url,
      refreshMinutes: cfg.refreshMinutes,
      status: xmltvState.status,
      lastSync: xmltvState.url === cfg.url ? xmltvState.lastSync : 0,
      channels: xmltvState.url === cfg.url ? xmltvState.map.size : 0,
    });
  }
  if (pathname === "/api/admin/epg" && method === "POST") {
    const existing = readEpgConfig(request);
    let body: { mode?: "native" | "xmltv"; url?: string; refreshMinutes?: number } = {};
    try {
      body = (await request.json()) as { mode?: "native" | "xmltv"; url?: string; refreshMinutes?: number };
    } catch {
      body = {};
    }
    const cleanUrl = (body.url ?? "").trim() || DEFAULT_EPG_URL;
    try {
      assertSafeExternalUrl(cleanUrl);
    } catch (e) {
      return json({ error: (e as Error).message }, 400);
    }
    const cfg = {
      mode: body.mode === "xmltv" ? ("xmltv" as const) : ("native" as const),
      url: cleanUrl,
      refreshMinutes:
        body.refreshMinutes !== undefined
          ? normalizeXmltvRefreshMinutes(body.refreshMinutes)
          : existing.refreshMinutes,
    };
    if (cfg.mode === "xmltv") {
      try {
        await refreshPagesXmltv(cfg.url);
      } catch {
        /* status captured in xmltvState */
      }
    }
    return json(
      {
        ok: true,
        mode: cfg.mode,
        url: cfg.url,
        refreshMinutes: cfg.refreshMinutes,
        status: xmltvState.status,
        lastSync: xmltvState.lastSync,
        channels: xmltvState.map.size,
      },
      200,
      { "set-cookie": epgSetCookieHeader(cfg, isHttps) }
    );
  }
  if (pathname === "/api/admin/epg/refresh" && method === "POST") {
    const cfg = readEpgConfig(request);
    if (cfg.mode !== "xmltv") return json({ error: "EPG mode is Native — switch to XMLTV first." }, 400);
    try {
      await refreshPagesXmltv(cfg.url);
      return json({ ok: true, status: xmltvState.status, lastSync: xmltvState.lastSync, channels: xmltvState.map.size });
    } catch (e) {
      return json({ error: (e as Error).message }, 502);
    }
  }

  if (pathname === "/api/favorites" && method === "GET") {
    return json({ ids: [...readFavs(request)] });
  }
  const favToggleMatch = /^\/api\/favorites\/([^/]+)\/toggle$/.exec(pathname);
  if (favToggleMatch && method === "POST") {
    const channelId = decodeURIComponent(favToggleMatch[1]);
    if (!/^[A-Za-z0-9._-]{1,64}$/.test(channelId)) {
      return json({ error: "Invalid channel id" }, 400);
    }
    const favs = readFavs(request);
    const favorited = !favs.has(channelId);
    if (favorited) favs.add(channelId);
    else favs.delete(channelId);
    return json({ favorited }, 200, { "set-cookie": favSetCookieHeader(favs, isHttps) });
  }

  if (pathname === "/api/channels" && method === "GET") {
    return json({ channels: await getAllPagesChannels() });
  }

  const loadPagesChannelEpg = async (channelId: string, date?: string): Promise<EpgProgram[]> => {
    const cfg = readEpgConfig(request);
    if (cfg.mode === "xmltv" && cfg.url) {
      try {
        await ensurePagesXmltvFresh(cfg.url, true, cfg.refreshMinutes * 60_000);
      } catch {
        /* fall back to cached XMLTV or native Jio EPG */
      }
      const x = xmltvState.map.get(channelId);
      if (x && x.length > 0) return date ? filterProgramsByDate(x, date) : x;
    }
    return fetchJioEpg(channelId, date);
  };

  if (pathname === "/api/epg/channels" && method === "GET") {
    const channels = await getAllPagesChannels();
    return json({
      date: getTodayDateKey(),
      timezone: EPG_TIMEZONE,
      count: channels.length,
      channels,
    });
  }

  const epgSubMatch = /^\/api\/epg\/([^/]+)\/(now|next)$/.exec(pathname);
  if (epgSubMatch && method === "GET") {
    const channelId = decodeURIComponent(epgSubMatch[1]);
    const kind = epgSubMatch[2];
    if (!isValidEpgChannelId(channelId)) return json({ error: "Invalid channel id" }, 400);
    const now = Date.now();
    const programs = await loadPagesChannelEpg(channelId);
    const { current, next } = pickCurrentAndNext(programs, now);
    if (kind === "now") {
      return json({ channelId, date: getTodayDateKey(now), timezone: EPG_TIMEZONE, now, current, program: current });
    }
    return json({ channelId, date: getTodayDateKey(now), timezone: EPG_TIMEZONE, now, next, program: next });
  }

  const epgMatch = /^\/api\/epg\/([^/]+)$/.exec(pathname);
  if (epgMatch && method === "GET") {
    const channelId = decodeURIComponent(epgMatch[1]);
    if (!isValidEpgChannelId(channelId)) return json({ error: "Invalid channel id" }, 400);
    const rawDate = (url.searchParams.get("date") ?? "").trim();
    if (rawDate && !isValidDateKey(rawDate)) {
      return json({ error: "Invalid date format. Use YYYY-MM-DD." }, 400);
    }
    const date = rawDate || undefined;
    const programs = await loadPagesChannelEpg(channelId, date);
    return json({
      channelId,
      date: date ?? getTodayDateKey(),
      timezone: EPG_TIMEZONE,
      count: programs.length,
      programs,
    });
  }

  if (pathname === "/epg.xml" && method === "GET") {
    const cfg = readEpgConfig(request);
    if (cfg.mode === "xmltv" && cfg.url) {
      try {
        await ensurePagesXmltvFresh(cfg.url, false, cfg.refreshMinutes * 60_000);
        if (xmltvState.rawText) {
          return new Response(xmltvState.rawText, {
            status: 200,
            headers: { "content-type": "application/xml; charset=utf-8", "cache-control": "no-store" },
          });
        }
      } catch {
        /* fall through to channel-only XMLTV */
      }
    }
    const channels = await getAllPagesChannels();
    const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
    const xml =
      '<?xml version="1.0" encoding="UTF-8"?>\n<tv generator-info-name="JTV Server">\n' +
      channels
        .map((c) => `  <channel id="${esc(c.id)}"><display-name>${esc(c.name)}</display-name><icon src="${esc(c.logoUrl)}"/></channel>`)
        .join("\n") +
      "\n</tv>\n";
    return new Response(xml, {
      status: 200,
      headers: { "content-type": "application/xml; charset=utf-8", "cache-control": "no-store" },
    });
  }

  const playMatch = /^\/api\/play\/([^/]+)$/.exec(pathname);
  if (playMatch && method === "GET") {
    const key = decodeURIComponent(playMatch[1]);
    const ch = await lookupChannel(key);
    if (!ch) {
      return json(
        { error: "This channel requires a Jio companion backend (set BACKEND_URL in Cloudflare Pages)." },
        502
      );
    }
    const src = {
      name: "M3U Playlist",
      channelId: String(ch.channelNumber),
      isMpd: ch.isMpd,
      manifestUrl: ch.streamUrl,
      hasDrm: ch.isMpd && !!ch.licenseKey,
      licenseKey: ch.licenseKey || undefined,
      entitled: true,
    };
    return json({
      ...src,
      sources: [src],
    });
  }

  if (pathname === "/api/proxy" && method === "GET") {
    const cid = url.searchParams.get("cid") ?? "";
    const rawU = url.searchParams.get("u") ?? "";
    if (!cid || !rawU) return json({ error: "cid and u are required" }, 400);
    try {
      const targetUrl = rawU;
      const segPrefix = `/api/proxy?cid=${encodeURIComponent(cid)}&u=`;
      return await proxyStreamResponse(cid, targetUrl, segPrefix, request.headers.get("range"));
    } catch (err) {
      return json({ error: (err as Error).message }, 502);
    }
  }

  if (pathname === "/playlist.m3u" && method === "GET") {
    const map = await getExtraMap();
    let channels = extraMapToChannels(map);
    if (url.searchParams.get("fav") === "1") {
      const favs = readFavs(request);
      channels = channels.filter((c) => favs.has(c.id));
    }
    const body = buildM3uPlaylist(channels, map, url.origin, url);
    return new Response(body, {
      status: 200,
      headers: {
        "content-type": "audio/x-mpegurl; charset=utf-8",
        "cache-control": "no-store",
      },
    });
  }

  const liveMatch = /^\/live\/([^/]+)$/.exec(pathname);
  if (liveMatch && method === "GET") {
    const file = decodeURIComponent(liveMatch[1]);
    const cid = file.replace(/\.(m3u8|mpd)$/i, "");
    const ch = await lookupChannel(cid);
    if (!ch) return json({ error: "Channel not found" }, 404);
    try {
      const segPrefix = `${url.origin}/seg?cid=${encodeURIComponent(String(ch.channelNumber))}&u=`;
      return await proxyStreamResponse(String(ch.channelNumber), ch.streamUrl, segPrefix, null, ch.isMpd);
    } catch (err) {
      return json({ error: (err as Error).message }, 502);
    }
  }

  if (pathname === "/seg" && method === "GET") {
    const cid = url.searchParams.get("cid") ?? "";
    const rawU = url.searchParams.get("u") ?? "";
    if (!cid || !rawU) return json({ error: "cid and u are required" }, 400);
    try {
      const targetUrl = rawU;
      const segPrefix = `${url.origin}/seg?cid=${encodeURIComponent(cid)}&u=`;
      return await proxyStreamResponse(cid, targetUrl, segPrefix, request.headers.get("range"));
    } catch (err) {
      return json({ error: (err as Error).message }, 502);
    }
  }

  return json({ error: "Not available in standalone Cloudflare Pages mode (configure BACKEND_URL)." }, 501);
}

import { config } from "../config";
import { getStreamData, GeturlAuthError, type StreamData, type CatchupParams } from "../jio/stream";
import type { AuthData } from "../jio/types";
import { extractHdneaToken, extractTokenExpiryEpochSec } from "../jio/hdnea";
import { refreshNow } from "../refresh";
import { getStoredCredentials, saveStreamMode } from "../store/db";
import { isExtraChannel, getExtraChannel } from "../jio/extraChannels";
import { assertSafeExternalUrl } from "../util/safeUrl";
import {
  isCloudFrontGeoBlock,
  isJioHost,
  isJioUpstream,
  manifestDir,
  rewriteManifest,
  rewriteMpdForPlayer,
} from "./manifestUtils";

export { isCloudFrontGeoBlock, isJioHost, isJioUpstream, manifestDir, rewriteManifest, rewriteMpdForPlayer };

interface CachedStream {
  key: string;
  data: StreamData;
  hdnea: string;
  expiresAtMs: number;
}

interface DeadCacheEntry {
  error: Error;
  expiresAtMs: number;
}

const HDNEA_MARKER = "__hdnea__=";
const cache = new Map<string, CachedStream>();
const deadCache = new Map<string, DeadCacheEntry>();
const DEAD_CACHE_TTL_MS = 60_000; // 60 seconds cooldown for 404/403/down channels
/** Upstream timeouts: API-ish calls (manifest probe, license) vs. media segments (bigger bodies). */
const API_TIMEOUT_MS = 15_000;
const SEGMENT_TIMEOUT_MS = 20_000;

/**
 * A playback key is "channelId" (live), "hd.channelId" (live, Widevine DASH first: Jio's plain HLS of
 * many HD channels stops at 360p, the DASH goes to 1080p) or "cu.<base64url-json>" (catch-up), where the JSON is
 * `{c:channelId, s:srno, p:programId, b:beginMs, e:endMs, t:showtime}` — everything getStreamData needs
 * to re-resolve a past show's VOD stream on demand (e.g. after a token refresh).
 */
function parseKey(key: string): { channelId: string; catchup?: CatchupParams; hd?: boolean } {
  if (/^hd\.\d{1,7}$/.test(key)) return { channelId: key.slice(3), hd: true };
  if (key.startsWith("cu.")) {
    try {
      const b64 = key.slice(3).replace(/-/g, "+").replace(/_/g, "/");
      const j = JSON.parse(Buffer.from(b64, "base64").toString("utf8"));
      return {
        channelId: String(j.c),
        catchup: { srno: String(j.s), programId: String(j.p ?? ""), beginMs: Number(j.b), endMs: Number(j.e), showtime: String(j.t ?? "") },
      };
    } catch { /* malformed — treat as a live channelId */ }
  }
  return { channelId: key };
}

// Per-channel decision (this process): "hls" = the non-DRM Fallback is alive; "drm" = it's dead (404),
// use the Widevine DASH instead. Decided once (first play) then reused so we skip the extra check.
const streamMode = new Map<string, "hls" | "drm">();

/** Remembers the decision for this process AND persists it (SQLite) for `/playlist.m3u?drm=hide`. */
function learnMode(channelId: string, mode: "hls" | "drm"): void {
  streamMode.set(channelId, mode);
  try { saveStreamMode(channelId, mode, Date.now()); } catch (e) {
    console.warn("[proxy] could not persist stream mode:", (e as Error).message);
  }
}

/** A manifest URL is "alive" if it returns 2xx and looks like a real HLS/DASH manifest (not a 404 page).
 *  Some channels (e.g. Zee TV HD) hand back a token-signed URL whose CDN path doesn't actually exist. */
async function masterAlive(url: string, headers: Record<string, string>): Promise<boolean> {
  try {
    const res = await fetch(url, { headers, signal: AbortSignal.timeout(API_TIMEOUT_MS) });
    if (res.status < 200 || res.status >= 300) return false;
    const t = (await res.text()).trimStart();
    return t.startsWith("#EXTM3U") || t.startsWith("<?xml") || t.startsWith("<MPD");
  } catch {
    return false;
  }
}

/** In-flight resolves per key: concurrent requests for the same channel / catch-up share one geturl. */
const resolving = new Map<string, Promise<CachedStream>>();

/** Single-flight wrapper: a player opening a channel fires several requests at once (manifest, key,
 *  first segments); without this each would call Jio's geturl separately. */
function resolve(key: string): Promise<CachedStream> {
  const pending = resolving.get(key);
  if (pending) return pending;
  const p = resolveOnce(key).finally(() => {
    if (resolving.get(key) === p) resolving.delete(key);
  });
  resolving.set(key, p);
  return p;
}

async function resolveOnce(key: string): Promise<CachedStream> {
  const dead = deadCache.get(key);
  if (dead && Date.now() < dead.expiresAtMs) {
    throw dead.error;
  }

  const { channelId, catchup, hd } = parseKey(key);
  const creds = getStoredCredentials();
  if (!creds) throw new Error("No active login on the server — sign in on the Account page first.");
  const cachedMode = catchup ? undefined : streamMode.get(channelId);
  const opts = catchup ? { catchup } : { preferDrm: hd || cachedMode === "drm" };

  const markDead = (err: Error) => {
    deadCache.set(key, { error: err, expiresAtMs: Date.now() + DEAD_CACHE_TTL_MS });
    return err;
  };

  // A 403 from geturl is per-channel: Jio blocks it for this account (delisted / licensing) even though
  // it's still in the channel list. It's NOT a token or plan issue and no refresh fixes it.
  const blocked = () =>
    markDead(new Error("Jio blocked this channel (HTTP 403) — it isn't available on your account right now even though it's listed. A few channels are like this regardless of plan; if there's an HD version of the same channel, try that."));
  let activeCreds: AuthData = creds;
  let data: StreamData;
  try {
    data = await getStreamData(channelId, creds, opts);
  } catch (e) {
    if (e instanceof GeturlAuthError) {
      if (e.status === 403) throw blocked();
      // 401/419 means the access token is stale — refresh once (shared, single-flight) and retry.
      // If another request already refreshed while this one was in flight, just use the new token.
      const latest = getStoredCredentials();
      const r = latest && latest.authToken !== creds.authToken ? { ok: true } : await refreshNow({ force: true });
      const refreshed = getStoredCredentials();
      if (!r.ok || !refreshed || refreshed.authToken === creds.authToken) {
        throw markDead(new Error(r.error ?? "The Jio sign-in on this server has expired — sign in again on the Account page."));
      }
      activeCreds = refreshed;
      try {
        data = await getStreamData(channelId, refreshed, opts);
      } catch (e2) {
        if (e2 instanceof GeturlAuthError && e2.status === 403) throw blocked();
        throw e2;
      }
    } else {
      throw e;
    }
  }

  // First live play of a channel: verify the URL Jio gave us actually resolves. Some channels hand back
  // a token-signed URL whose CDN path 404s. If the non-DRM HLS is dead, try the DRM DASH; if BOTH are
  // dead the channel is simply down on Jio's side, so say so plainly instead of failing to parse a 404.
  if (hd) {
    // HD key: the DASH if it's alive, else whatever the plain key plays. Remembered as mode "hls" under
    // the key "hd.<id>", so the hd=1 playlist lists that channel as a plain entry from the next refresh.
    const dashOk = data.isMpd && (await masterAlive(data.streamUrl, data.streamHeaders));
    try { saveStreamMode(key, dashOk ? "drm" : "hls", Date.now()); } catch { /* best effort */ }
    if (!dashOk) {
      const plain = await getStream(channelId);
      cache.set(key, { ...plain, key });
      return cache.get(key)!;
    }
  } else if (!catchup && cachedMode === undefined && data.streamUrl) {
    const down = () =>
      markDead(new Error("This channel is temporarily unavailable on Jio's servers (its stream URL returns 404). It's a Jio-side outage for this channel, not a login/plan issue — try again later or pick another channel."));
    if (!data.isMpd) {
      if (!(await masterAlive(data.streamUrl, data.streamHeaders))) {
        // HLS Fallback is dead — try the Widevine DASH.
        const drm = await getStreamData(channelId, activeCreds, { preferDrm: true });
        if (drm.isMpd && drm.streamUrl && (await masterAlive(drm.streamUrl, drm.streamHeaders))) {
          data = drm; learnMode(channelId, "drm");
        } else {
          throw down();
        }
      } else {
        learnMode(channelId, "hls");
      }
    } else if (!(await masterAlive(data.streamUrl, data.streamHeaders))) {
      throw down();
    } else {
      learnMode(channelId, "drm");
    }
  } else if (catchup && !data.isMpd && data.streamUrl) {
    if (!(await masterAlive(data.streamUrl, data.streamHeaders))) {
      // Catch-up HLS returned 404/dead (e.g. Sony YAY / Sony channels) — fall back to Widevine DASH
      try {
        const drm = await getStreamData(channelId, activeCreds, { catchup, preferDrm: true });
        if (drm.isMpd && drm.streamUrl && (await masterAlive(drm.streamUrl, drm.streamHeaders))) {
          data = drm;
        }
      } catch {}
    }
  }

  deadCache.delete(key);
  const hdnea = extractHdneaToken(data.streamUrl);
  const expSec = extractTokenExpiryEpochSec(hdnea);
  const expiresAtMs = expSec > 0 ? expSec * 1000 : Date.now() + 90_000;
  const entry: CachedStream = { key, data, hdnea, expiresAtMs };
  cache.set(key, entry);
  return entry;
}

/** Returns cached stream data, re-resolving a fresh __hdnea__ token ~15s before it expires. */
export async function getStream(key: string): Promise<CachedStream> {
  // Arbitrary keys would each trigger a Jio geturl call and a never-evicted cache entry.
  if (!isValidStreamKey(key)) throw new Error("Invalid channel id");
  const c = cache.get(key);
  if (c && Date.now() < c.expiresAtMs - 15_000) return c;
  return resolve(key);
}

/** Rewrites the `__hdnea__` query token in a Jio URL to the freshest one. */
function withFreshToken(url: string, hdnea: string): string {
  if (!hdnea) return url;
  const i = url.indexOf(HDNEA_MARKER);
  return i >= 0 ? url.slice(0, i + HDNEA_MARKER.length) + hdnea : url;
}

/** A live channel id ("154"), m3u backup ("m3u.154"), hd key ("hd.154"), or catch-up key ("cu.<base64url>"). */
export function isValidStreamKey(key: string): boolean {
  return (
    /^((hd|m3u)\.)?\d{1,7}$/.test(key) ||
    /^cu\.[A-Za-z0-9_-]{1,2048}$/.test(key) ||
    /^(m3u\.)?zee_[A-Za-z0-9_.-]+$/i.test(key) ||
    isExtraChannel(key) ||
    (key.startsWith("m3u.") && isExtraChannel(key.slice(4)))
  );
}

/** fetch() that follows redirects only while they stay on allowed hosts (credentials ride along).
 *  `jioOnly`: the request carries Jio credentials, so every hop must stay on a Jio host. */
export async function fetchJio(url: string, init: RequestInit, jioOnly: boolean, hops = 3): Promise<Response> {
  if (!(jioOnly ? isJioHost(url) : isJioUpstream(url))) throw new Error("Refusing to fetch an untrusted URL through the stream proxy");
  const res = await fetch(url, { ...init, redirect: "manual", signal: AbortSignal.timeout(SEGMENT_TIMEOUT_MS) });
  const loc = res.headers.get("location");
  if (res.status >= 300 && res.status < 400 && loc && hops > 0) {
    return fetchJio(new URL(loc, url).toString(), init, jioOnly, hops - 1);
  }
  return res;
}

/**
 * Proxies one upstream request (manifest or segment) with a fresh token + the stream headers, so the
 * browser never talks to the CDN directly (defeats CORS) and never sees an expired token.
 */
export async function proxyUpstream(
  channelId: string,
  targetUrl: string,
  rangeHeader?: string
): Promise<Response> {
  if (!isValidStreamKey(channelId)) throw new Error("Invalid channel id");
  const explicitM3u = channelId.startsWith("m3u.") ? channelId.slice(4) : "";
  const hasCreds = !!getStoredCredentials();
  const hdPlainId = /^hd\.\d{1,7}$/.test(channelId) && !hasCreds && isExtraChannel(channelId.slice(3))
    ? channelId.slice(3)
    : "";
  const plainExtraId = !hasCreds && isExtraChannel(channelId) ? channelId : "";
  const extraId =
    explicitM3u && isExtraChannel(explicitM3u)
      ? explicitM3u
      : hdPlainId || (channelId.startsWith("zee_") && isExtraChannel(channelId) ? channelId : plainExtraId);
  const extra = Boolean(extraId);
  // Third-party hosts are only for extra channels; a Jio channel's request carries the account's tokens.
  if (!(extra ? isJioUpstream(targetUrl) : isJioHost(targetUrl))) throw new Error("Refusing to fetch an untrusted URL through the stream proxy");

  if (extra) {
    const ch = await getExtraChannel(extraId);
    const headers: Record<string, string> = {};
    if (ch?.userAgent) headers["User-Agent"] = ch.userAgent;
    if (ch?.referer) headers["Referer"] = ch.referer;
    if (ch?.origin) headers["Origin"] = ch.origin;
    if (ch?.cookie) headers["Cookie"] = ch.cookie;
    if (rangeHeader) headers["Range"] = rangeHeader;
    return fetchJio(targetUrl, { headers }, false);
  }

  const c = await getStream(channelId);
  const url = withFreshToken(targetUrl, c.hdnea);
  // The AES-128 key for the non-DRM "Fallback" HLS lives on tv.media.jio.com and authenticates like
  // the Widevine license server (ssoToken/Accesstoken/crmid…), NOT like the CDN (which uses the
  // __hdnea__ cookie). Sending stream headers there yields a 403 and playback fails to decrypt, so use
  // the license headers for key requests instead.
  const isKey = /\.pkey(\?|$)/i.test(targetUrl) || /aes128\.key/i.test(targetUrl) || /(^|\/\/)tv\.media\.jio\.com\//i.test(targetUrl);
  const headers: Record<string, string> = { ...(isKey ? c.data.licenseHeaders : c.data.streamHeaders) };
  if (!isKey && c.hdnea) headers["Cookie"] = HDNEA_MARKER + c.hdnea;
  if (rangeHeader) headers["Range"] = rangeHeader;
  return fetchJio(url, { headers }, true);
}

/** Forwards a Widevine license challenge to Jio's license server with the correct headers. */
export async function proxyLicense(channelId: string, challenge: Buffer): Promise<Buffer> {
  const c = await getStream(channelId);
  if (!c.data.licenseUrl) throw new Error("Channel has no DRM license URL");
  // The license headers carry ssoToken/Accesstoken: only ever to a Jio host, every redirect checked.
  const res = await fetchJio(c.data.licenseUrl, {
    method: "POST",
    headers: c.data.licenseHeaders,
    body: new Uint8Array(challenge),
  }, true);
  if (!res.ok) throw new Error(`License request failed (HTTP ${res.status})`);
  return Buffer.from(await res.arrayBuffer());
}

/** Forwards a license challenge to the server's configured licensed multi-DRM endpoint (never exposing tokens to clients). */
export async function proxyConfiguredDrmLicense(challenge: Buffer): Promise<Buffer> {
  if (!config.drm.licenseUrl) throw new Error("No licensed DRM server URL configured (set DRM_LICENSE_URL).");
  const initialUrl = assertSafeExternalUrl(config.drm.licenseUrl);
  const allowedOrigin = initialUrl.origin;
  const headers: Record<string, string> = { "Content-Type": "application/octet-stream" };
  if (config.drm.authToken) {
    if (!/^[A-Za-z0-9-]+$/.test(config.drm.authHeader)) {
      throw new Error("Invalid DRM_LICENSE_AUTH_HEADER name.");
    }
    headers[config.drm.authHeader] = config.drm.authToken;
  }

  let currentUrl = initialUrl.toString();
  let res: Response | null = null;
  for (let hops = 0; hops <= 3; hops++) {
    const hopUrl = assertSafeExternalUrl(currentUrl);
    if (hopUrl.origin !== allowedOrigin) {
      throw new Error("Refusing to follow DRM license redirect to a different origin.");
    }
    res = await fetch(hopUrl.toString(), {
      method: "POST",
      headers,
      body: new Uint8Array(challenge),
      redirect: "manual",
      signal: AbortSignal.timeout(API_TIMEOUT_MS),
    });
    const loc = res.headers.get("location");
    if (res.status >= 300 && res.status < 400 && loc && hops < 3) {
      currentUrl = new URL(loc, hopUrl).toString();
      continue;
    }
    break;
  }
  if (!res || !res.ok) throw new Error(`DRM license request failed (HTTP ${res?.status ?? 0})`);
  return Buffer.from(await res.arrayBuffer());
}

export interface PlaybackSource {
  name: string;
  channelId: string;
  isMpd: boolean;
  manifestUrl: string;
  hasDrm: boolean;
  licenseKey?: string;
  licenseServerUrl?: string;
  entitled: boolean;
}

/** The real manifest URL(s) + DRM flags the web player needs: JioTV first (when available), M3U Playlist second. */
export async function getPlaybackInfo(key: string) {
  const plainKey = key.replace(/^(hd|m3u)\./, "");
  const isExplicitM3u = key.startsWith("m3u.");
  const sources: PlaybackSource[] = [];
  let jioError: unknown = null;

  // First source: JioTV (whenever the server has Jio credentials and the caller didn't force m3u.*)
  if (!isExplicitM3u && getStoredCredentials()) {
    try {
      const c = await getStream(key);
      // "PayWall" in the URL = not subscribed. (A plain "Fallback" is a real non-DRM stream — entitled.)
      const entitled = !/paywall/i.test(c.data.streamUrl);
      sources.push({
        name: "JioTV",
        channelId: key,
        isMpd: c.data.isMpd,
        manifestUrl: c.data.streamUrl,
        hasDrm: c.data.isMpd && c.data.licenseUrl.length > 0,
        entitled,
      });
    } catch (err) {
      jioError = err;
    }
  }

  // Second source: M3U Playlist backup (or primary when not signed into JioTV / JioTV-only failed)
  const extraLookup = isExtraChannel(plainKey) ? plainKey : isExtraChannel(key) ? key : "";
  if (extraLookup) {
    const ch = await getExtraChannel(extraLookup);
    if (ch) {
      const useServerDrm = ch.isMpd && !ch.licenseKey && Boolean(config.drm.licenseUrl);
      sources.push({
        name: "M3U Playlist",
        channelId: `m3u.${extraLookup}`,
        isMpd: ch.isMpd,
        manifestUrl: ch.streamUrl,
        hasDrm: ch.isMpd && (!!ch.licenseKey || useServerDrm),
        licenseKey: ch.licenseKey,
        ...(useServerDrm ? { licenseServerUrl: "/api/drm/license" } : {}),
        entitled: true,
      });
    }
  }

  if (sources.length === 0) {
    if (jioError) throw jioError;
    const c = await getStream(key);
    const entitled = !/paywall/i.test(c.data.streamUrl);
    const src: PlaybackSource = {
      name: "JioTV",
      channelId: key,
      isMpd: c.data.isMpd,
      manifestUrl: c.data.streamUrl,
      hasDrm: c.data.isMpd && c.data.licenseUrl.length > 0,
      entitled,
    };
    sources.push(src);
  }

  return {
    ...sources[0],
    sources,
  };
}

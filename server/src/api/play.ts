import { Readable } from "node:stream";
import type { FastifyInstance } from "fastify";
import { requireAdmin, requireServerToken } from "./auth";
import { getChannels } from "../jio/channels";
import { getNativeEpg } from "../jio/epg";
import {
  EPG_TIMEZONE,
  filterProgramsByDate,
  getTodayDateKey,
  isValidDateKey,
  isValidEpgChannelId,
  pickCurrentAndNext,
} from "../jio/epgHelpers";
import { getXmltvEpg, ensureXmltvFresh, refreshXmltv, xmltvStatus } from "../jio/xmltvEpg";
import { getEpgConfig, setEpgConfig } from "../store/settings";
import { getFavorites, toggleFavorite, setFavorites } from "../store/db";
import { config } from "../config";
import { getPlaybackInfo, proxyUpstream, proxyLicense, proxyConfiguredDrmLicense, rewriteManifest, isCloudFrontGeoBlock } from "../proxy/streamProxy";
import { assertSafeExternalUrl } from "../util/safeUrl";
import {
  addCustomPlaylistUrl,
  listCustomPlaylists,
  refreshCustomPlaylists,
  removeCustomPlaylist,
  uploadCustomPlaylistFile,
} from "../jio/customPlaylists";
import { loadExtraChannels } from "../jio/extraChannels";

/**
 * Web-player endpoints (guarded by the admin session — the browser player is an admin feature; the
 * TVs play directly and don't use these).
 */
export async function registerPlayRoutes(app: FastifyInstance): Promise<void> {
  app.get("/api/channels", { preHandler: requireAdmin }, async () => ({
    channels: await getChannels(),
  }));

  const loadChannelEpg = async (channelId: string, date?: string) => {
    // Use the XMLTV guide when configured (and it has data for this channel), else native Jio EPG.
    const cfg = getEpgConfig();
    if (cfg.mode === "xmltv" && cfg.url) {
      try {
        await ensureXmltvFresh(cfg.url, { maxAgeMs: cfg.refreshMinutes * 60_000, backgroundIfCached: true });
      } catch {
        /* fall back to existing cache or native Jio EPG */
      }
      const x = getXmltvEpg(channelId);
      if (x.length) {
        return date ? filterProgramsByDate(x, date) : x;
      }
    }
    return getNativeEpg(channelId, date ? { date } : {});
  };

  // All channels available for EPG lookups (registered before `/api/epg/:id`).
  app.get("/api/epg/channels", { preHandler: requireAdmin }, async () => {
    const channels = await getChannels();
    return {
      date: getTodayDateKey(),
      timezone: EPG_TIMEZONE,
      count: channels.length,
      channels,
    };
  });

  // Currently airing programme for a channel.
  app.get<{ Params: { id: string } }>(
    "/api/epg/:id/now",
    { preHandler: requireAdmin },
    async (req, reply) => {
      const channelId = req.params.id;
      if (!isValidEpgChannelId(channelId)) return reply.code(400).send({ error: "Invalid channel id" });
      const now = Date.now();
      const programs = await loadChannelEpg(channelId);
      const { current } = pickCurrentAndNext(programs, now);
      return {
        channelId,
        date: getTodayDateKey(now),
        timezone: EPG_TIMEZONE,
        now,
        current,
        program: current,
      };
    }
  );

  // Next upcoming programme for a channel.
  app.get<{ Params: { id: string } }>(
    "/api/epg/:id/next",
    { preHandler: requireAdmin },
    async (req, reply) => {
      const channelId = req.params.id;
      if (!isValidEpgChannelId(channelId)) return reply.code(400).send({ error: "Invalid channel id" });
      const now = Date.now();
      const programs = await loadChannelEpg(channelId);
      const { next } = pickCurrentAndNext(programs, now);
      return {
        channelId,
        date: getTodayDateKey(now),
        timezone: EPG_TIMEZONE,
        now,
        next,
        program: next,
      };
    }
  );

  // Full channel schedule, optionally filtered by `?date=YYYY-MM-DD` (defaults/rolls over daily to today in IST).
  app.get<{ Params: { id: string }; Querystring: { date?: string } }>(
    "/api/epg/:id",
    { preHandler: requireAdmin },
    async (req, reply) => {
      const channelId = req.params.id;
      if (!isValidEpgChannelId(channelId)) return reply.code(400).send({ error: "Invalid channel id" });
      const rawDate = (req.query?.date ?? "").trim();
      if (rawDate && !isValidDateKey(rawDate)) {
        return reply.code(400).send({ error: "Invalid date format. Use YYYY-MM-DD." });
      }
      const date = rawDate || undefined;
      const programs = await loadChannelEpg(channelId, date);
      return {
        channelId,
        date: date ?? getTodayDateKey(),
        timezone: EPG_TIMEZONE,
        count: programs.length,
        programs,
      };
    }
  );

  // EPG source config + XMLTV refresh.
  app.get("/api/admin/epg", { preHandler: requireAdmin }, async () => ({ ...getEpgConfig(), ...xmltvStatus() }));
  app.post("/api/admin/epg", { preHandler: requireAdmin }, async (req, reply) => {
    const { mode, url, refreshMinutes } = (req.body ?? {}) as {
      mode?: "native" | "xmltv";
      url?: string;
      refreshMinutes?: number;
    };
    const cleanUrl = (url ?? "").trim();
    if (cleanUrl) {
      try {
        assertSafeExternalUrl(cleanUrl);
      } catch (e) {
        return reply.code(400).send({ error: (e as Error).message });
      }
    }
    setEpgConfig(mode === "xmltv" ? "xmltv" : "native", cleanUrl, refreshMinutes);
    const cfg = getEpgConfig();
    if (cfg.mode === "xmltv") refreshXmltv(cfg.url).catch(() => {}); // fire-and-forget download
    return { ok: true, ...cfg, ...xmltvStatus() };
  });
  app.post("/api/admin/epg/refresh", { preHandler: requireAdmin }, async (_req, reply) => {
    const cfg = getEpgConfig();
    if (cfg.mode !== "xmltv") return reply.code(400).send({ error: "EPG mode is Native — switch to XMLTV first." });
    try {
      await refreshXmltv(cfg.url);
      return { ok: true, ...xmltvStatus() };
    } catch (e) {
      return reply.code(502).send({ error: (e as Error).message });
    }
  });

  // Custom M3U playlists (remote URL + local file upload).
  app.get("/api/admin/playlists", { preHandler: requireAdmin }, async () => ({
    playlists: listCustomPlaylists(),
  }));
  app.post("/api/admin/playlists", { preHandler: requireAdmin }, async (req, reply) => {
    const body = (req.body ?? {}) as { name?: string; url?: string };
    try {
      const playlist = await addCustomPlaylistUrl({ name: body.name, url: body.url });
      await loadExtraChannels(true);
      return { ok: true, playlist, playlists: listCustomPlaylists() };
    } catch (e) {
      const msg = (e as Error).message || "Failed to add playlist URL";
      const code = /HTTP \d+|redirect|download/i.test(msg) ? 502 : 400;
      return reply.code(code).send({ error: msg });
    }
  });
  app.post("/api/admin/playlists/upload", { preHandler: requireAdmin }, async (req, reply) => {
    const body = (req.body ?? {}) as { name?: string; fileName?: string; content?: string };
    try {
      const playlist = uploadCustomPlaylistFile({
        name: body.name,
        fileName: body.fileName,
        content: body.content,
      });
      await loadExtraChannels(true);
      return { ok: true, playlist, playlists: listCustomPlaylists() };
    } catch (e) {
      return reply.code(400).send({ error: (e as Error).message || "Failed to upload playlist file" });
    }
  });
  app.post("/api/admin/playlists/refresh", { preHandler: requireAdmin }, async (_req, reply) => {
    try {
      const result = await refreshCustomPlaylists();
      await loadExtraChannels(true);
      return { ok: true, ...result };
    } catch (e) {
      return reply.code(502).send({ error: (e as Error).message || "Failed to refresh playlists" });
    }
  });
  app.delete<{ Params: { id: string } }>(
    "/api/admin/playlists/:id",
    { preHandler: requireAdmin },
    async (req, reply) => {
      try {
        const removed = removeCustomPlaylist(req.params.id);
        if (!removed) return reply.code(404).send({ error: "Playlist not found" });
        await loadExtraChannels(true);
        return { ok: true, playlists: listCustomPlaylists() };
      } catch (e) {
        return reply.code(400).send({ error: (e as Error).message || "Failed to remove playlist" });
      }
    }
  );

  // ── Favorites (shared across TVs + web player) ──
  // Web player (admin session):
  app.get("/api/favorites", { preHandler: requireAdmin }, async () => ({ ids: getFavorites() }));
  app.post<{ Params: { id: string } }>(
    "/api/favorites/:id/toggle",
    { preHandler: requireAdmin },
    async (req) => ({ favorited: toggleFavorite(req.params.id) })
  );
  // TVs (bearer token) — pull the shared set, or replace it with the TV's local set:
  app.get("/api/tv/favorites", { preHandler: requireServerToken }, async () => ({ ids: getFavorites() }));
  app.put<{ Body: { ids?: string[] } }>(
    "/api/tv/favorites",
    { preHandler: requireServerToken },
    async (req) => {
      const ids = Array.isArray(req.body?.ids) ? req.body!.ids!.map(String) : [];
      setFavorites(ids);
      return { ids: getFavorites() };
    }
  );

  // Manifest URL + DRM flags the player feeds to Shaka.
  app.get<{ Params: { id: string } }>(
    "/api/play/:id",
    { preHandler: requireAdmin },
    async (req, reply) => {
      try {
        return await getPlaybackInfo(req.params.id);
      } catch (err) {
        return reply.code(502).send({ error: (err as Error).message });
      }
    }
  );

  // Generic upstream proxy (manifest + segments), token injected server-side.
  app.get<{ Querystring: { cid?: string; u?: string } }>(
    "/api/proxy",
    // Hundreds of segment requests per minute: keep them out of the request log.
    { logLevel: "warn", preHandler: requireAdmin },
    async (req, reply) => {
      const { cid, u } = req.query;
      if (!cid || !u) return reply.code(400).send({ error: "cid and u are required" });
      try {
        const target = u;
        // Don't forward Range for manifests: we buffer + rewrite the whole document, and a partial
        // (206) response would truncate it. Segments still honour Range for seeking.
        const isManifestUrl = /\.(mpd|m3u8)(\?|$)/i.test(target);
        const upstream = await proxyUpstream(cid, target, isManifestUrl ? undefined : (req.headers["range"] as string | undefined));
        // Upstream bytes are served from our origin: never let a text/html answer run script here.
        reply.header("x-content-type-options", "nosniff");
        reply.header("content-security-policy", "sandbox");
        const contentType = upstream.headers.get("content-type") ?? "";

        // Manifests are small: buffer + rewrite URLs so the browser resolves media via the proxy.
        const looksManifest =
          isManifestUrl ||
          contentType.toLowerCase().includes("mpegurl") ||
          contentType.toLowerCase().includes("dash+xml");
        if (looksManifest) {
          if (!upstream.ok) {
            const errBody = await upstream.text();
            reply.code(upstream.status);
            if (isCloudFrontGeoBlock(upstream.status, errBody)) {
              reply.header("x-geo-blocked", "1");
              reply.header("content-type", "text/plain; charset=utf-8");
              return reply.send("CloudFront geo-blocked this stream outside India (HTTP 403).");
            }
            reply.header("content-type", contentType || "text/plain; charset=utf-8");
            return reply.send(errBody);
          }
          const text = await upstream.text();
          const baseManifestUrl = upstream.url || target;
          const rewritten = rewriteManifest(text, contentType, baseManifestUrl, `/api/proxy?cid=${encodeURIComponent(cid)}&u=`);
          // Always 200: we return the full rewritten document, so a pass-through 206 (which hls.js
          // rejects when it lacks a Content-Range header) would be incorrect.
          reply.code(200);
          reply.header("content-type", contentType || "application/vnd.apple.mpegurl");
          return reply.send(rewritten ?? text);
        }

        reply.code(upstream.status);
        for (const h of ["content-type", "content-length", "accept-ranges", "content-range"]) {
          const v = upstream.headers.get(h);
          if (v) reply.header(h, v);
        }
        if (!upstream.body) return reply.send();
        return reply.send(Readable.fromWeb(upstream.body as any));
      } catch (err) {
        return reply.code(502).send({ error: (err as Error).message });
      }
    }
  );

  // Widevine license proxy (raw challenge in, license bytes out).
  app.post<{ Params: { id: string } }>(
    "/api/play/:id/license",
    { preHandler: requireAdmin },
    async (req, reply) => {
      try {
        const challenge = req.body as Buffer;
        const license = await proxyLicense(req.params.id, challenge);
        reply.header("content-type", "application/octet-stream");
        return reply.send(license);
      } catch (err) {
        return reply.code(502).send({ error: (err as Error).message });
      }
    }
  );

  // Configured licensed multi-DRM server status & proxy (never reveals endpoint URL or auth token).
  app.get("/api/drm/status", { preHandler: requireAdmin }, async () => ({
    configured: Boolean(config.drm.licenseUrl),
  }));

  app.post(
    "/api/drm/license",
    { config: { rateLimit: { max: 60, timeWindow: "1 minute" } }, bodyLimit: 64 * 1024, preHandler: requireAdmin },
    async (req, reply) => {
      const challenge = req.body;
      if (!Buffer.isBuffer(challenge) || challenge.length === 0) {
        return reply.code(400).send({ error: "Empty license challenge" });
      }
      try {
        const license = await proxyConfiguredDrmLicense(challenge);
        reply.header("content-type", "application/octet-stream");
        return reply.send(license);
      } catch (err) {
        return reply.code(502).send({ error: (err as Error).message });
      }
    }
  );
}

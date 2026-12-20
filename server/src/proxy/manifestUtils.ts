/** Lower-cased hostname of an http(s) URL, or "" for anything else. */
function httpHost(raw: string): string {
  try {
    const u = new URL(raw);
    return u.protocol === "https:" || u.protocol === "http:" ? u.hostname.toLowerCase() : "";
  } catch {
    return "";
  }
}

/** Jio's own servers — the only hosts the account's Jio credentials (ssoToken, Accesstoken, __hdnea__…) may go to. */
export function isJioHost(raw: string): boolean {
  const h = httpHost(raw);
  return h === "jio.com" || h.endsWith(".jio.com") || h.endsWith(".jiocdn.com");
}

/** Detects CloudFront's regional access block HTML page (HTTP 403). */
export function isCloudFrontGeoBlock(status: number, body: string): boolean {
  return status === 403 && /block access from your country/i.test(body);
}

/**
 * Hosts the proxy may fetch at all: Jio, plus the third-party CDNs extra (non-Jio) channels stream
 * from. Without this, `/seg?u=https://anything` would reach the LAN / cloud metadata and stream the
 * answer back. Third-party hosts only ever get an extra channel's own headers.
 */
export function isJioUpstream(raw: string): boolean {
  const h = httpHost(raw);
  return (
    isJioHost(raw) ||
    h.endsWith(".workers.dev") ||
    h.endsWith(".pages.dev") ||
    h.endsWith(".cloudfront.net") ||
    h.endsWith(".allinonereborn2.online") ||
    h === "fta.ektv.in" ||
    h === "cdn.pishow.tv" ||
    h === "ottlive.co.in" || h.endsWith(".ottlive.co.in") ||
    h === "mumbai-edge.smartplaytv.in" ||
    h.endsWith(".akamaized.net") ||
    h.endsWith(".yuppcdn.net") ||
    h.endsWith(".vgcdn.net") ||
    h.endsWith(".tangotv.in") ||
    h.endsWith(".planetcast.in") ||
    h.endsWith(".5centscdn.com") ||
    h.endsWith(".wmncdn.net") ||
    h.endsWith(".anandmedia.net") ||
    h.endsWith(".logichost.in") ||
    h === "online.wayanadvision.in" ||
    h.endsWith(".streamhoster.com") ||
    h === "live.skystream.in" ||
    h === "iptv.mediavisionlive.in" ||
    h === "githubusercontent.com" || h.endsWith(".githubusercontent.com") ||
    h.endsWith(".rajtv.tv") ||
    h.endsWith(".massstream.net") ||
    h.endsWith(".galaxyott.live") ||
    h.endsWith(".villagetv.net") ||
    h === "live.cmr24.fm" ||
    h.endsWith(".livebox.co.in") ||
    h.endsWith(".mslivestream.net") ||
    h.endsWith(".circle7stream.com")
  );
}

/**
 * Drops HLS master-playlist variants whose vertical resolution exceeds `maxHeight` (e.g. 720),
 * keeping the `#EXT-X-STREAM-INF` tag together with its URI line. If every variant is above the cap
 * we keep the single lowest one so the playlist is never left empty. Non-variant lines pass through.
 */
function capVariants(lines: string[], maxHeight: number): string[] {
  const heightOf = (tag: string) => {
    const m = /RESOLUTION=\d+x(\d+)/i.exec(tag);
    return m ? Number(m[1]) : 0;
  };
  let anyKept = false;
  for (let i = 0; i < lines.length; i++) {
    if (lines[i].trim().startsWith("#EXT-X-STREAM-INF")) {
      const h = heightOf(lines[i]);
      if (!h || h <= maxHeight) {
        anyKept = true;
        break;
      }
    }
  }
  let smallest = Infinity;
  if (!anyKept) {
    for (const l of lines) if (l.trim().startsWith("#EXT-X-STREAM-INF")) smallest = Math.min(smallest, heightOf(l) || Infinity);
  }
  const out: string[] = [];
  for (let i = 0; i < lines.length; i++) {
    const t = lines[i].trim();
    if (t.startsWith("#EXT-X-STREAM-INF")) {
      const h = heightOf(lines[i]);
      const keep = anyKept ? !h || h <= maxHeight : h === smallest;
      const uri = i + 1 < lines.length ? lines[i + 1] : "";
      if (keep) {
        out.push(lines[i]);
        if (uri) out.push(uri);
      }
      i++;
      continue;
    }
    if (t.startsWith("#EXT-X-I-FRAME-STREAM-INF")) {
      const h = heightOf(lines[i]);
      if (h && h > maxHeight) continue;
      out.push(lines[i]);
      continue;
    }
    out.push(lines[i]);
  }
  return out;
}

/**
 * Rewrites a manifest so the browser player resolves media correctly through the proxy.
 * Returns the rewritten text, or null if this body isn't a manifest we should touch.
 */
export function rewriteManifest(
  body: string,
  contentType: string,
  requestedUrl: string,
  segPrefix: string,
  maxHeight?: number
): string | null {
  const ct = contentType.toLowerCase();
  const isMpd = ct.includes("dash+xml") || body.trimStart().startsWith("<");
  const isHls = ct.includes("mpegurl") || body.trimStart().startsWith("#EXTM3U");
  const baseDir = requestedUrl.slice(0, requestedUrl.lastIndexOf("/") + 1);
  const proxyPrefix = segPrefix;

  if (isMpd) {
    let safeBaseDir = baseDir;
    try {
      safeBaseDir = manifestDir(requestedUrl);
    } catch {
      /* keep fallback slice */
    }
    const escapedBaseDir = safeBaseDir.replace(/&/g, "&amp;");
    if (!/<BaseURL\b/i.test(body)) return body.replace(/(<MPD\b[^>]*>)/i, `$1<BaseURL>${escapedBaseDir}</BaseURL>`);
    return body.replace(/<BaseURL>([^<]*)<\/BaseURL>/gi, (m, raw: string) => {
      const trimmed = raw.trim().replace(/&amp;/g, "&");
      if (/^https?:\/\//i.test(trimmed)) return m;
      try {
        const abs = new URL(trimmed, requestedUrl).toString().replace(/&/g, "&amp;");
        return `<BaseURL>${abs}</BaseURL>`;
      } catch {
        return m;
      }
    });
  }

  if (isHls) {
    const abs = (u: string) => {
      try {
        return new URL(u, requestedUrl).toString();
      } catch {
        return u;
      }
    };
    const wrap = (u: string) => proxyPrefix + encodeURIComponent(abs(u));
    const lines = maxHeight && maxHeight > 0 ? capVariants(body.split("\n"), maxHeight) : body.split("\n");
    return lines
      .map((line) => {
        const t = line.trim();
        if (t === "") return line;
        if (t.startsWith("#")) {
          return line.replace(/URI="([^"]+)"/g, (_m, u) => `URI="${wrap(u)}"`);
        }
        return wrap(t);
      })
      .join("\n");
  }

  return null;
}

/** Directory of a manifest URL without its query: what relative DASH segment paths resolve against. */
export function manifestDir(url: string): string {
  const u = new URL(url);
  u.search = "";
  u.hash = "";
  return u.href.slice(0, u.href.lastIndexOf("/") + 1);
}

/**
 * Rewrites a Jio DASH manifest for an external player (Kodi / TiviMate / OTT Navigator).
 */
export function rewriteMpdForPlayer(body: string, manifestUrl: string, proxyDir: string): string {
  const dir = manifestDir(manifestUrl);
  const out = body.replace(/<Location>[\s\S]*?<\/Location>\s*/gi, "");
  if (!/<BaseURL\b/i.test(out)) return out.replace(/(<MPD\b[^>]*>)/i, `$1<BaseURL>${proxyDir}</BaseURL>`);
  return out.replace(/<BaseURL>([^<]*)<\/BaseURL>/gi, (m, raw: string) => {
    let abs: string;
    try {
      abs = new URL(raw.trim().replace(/&amp;/g, "&"), dir).href;
    } catch {
      return m;
    }
    return abs.startsWith(dir) ? `<BaseURL>${(proxyDir + abs.slice(dir.length)).replace(/&/g, "&amp;")}</BaseURL>` : m;
  });
}

import { assertSafeExternalUrl } from "../util/safeUrl";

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

const EXTRA_UPSTREAM_DOMAINS = [
  "workers.dev",
  "pages.dev",
  "cloudfront.net",
  "allinonereborn2.online",
  "ektv.in",
  "pishow.tv",
  "ottlive.co.in",
  "smartplaytv.in",
  "akamaized.net",
  "yuppcdn.net",
  "vgcdn.net",
  "tangotv.in",
  "planetcast.in",
  "5centscdn.com",
  "wmncdn.net",
  "anandmedia.net",
  "logichost.in",
  "wayanadvision.in",
  "streamhoster.com",
  "skystream.in",
  "mediavisionlive.in",
  "githubusercontent.com",
  "rajtv.tv",
  "massstream.net",
  "galaxyott.live",
  "villagetv.net",
  "live.cmr24.fm",
  "livebox.co.in",
  "mslivestream.net",
  "circle7stream.com",
  // Tamil local TV / OTT public stream domains (Ashoka Digital TV, Madurai IP TV, Jayam OTT, Joshua OTT, Vinayaga OTT)
  "7starcloud.com",
  "aalayamagimai.in",
  "adhisayamtv.org",
  "amagi.tv",
  "amazonaws.com",
  "amigofx.com",
  "apcloud.in",
  "app.ashoapp",
  "applelive.in",
  "applemedianetwork.com",
  "apserver.in",
  "arputharyesutv.com",
  "ashokadigital.net",
  "blessingtv.tv",
  "bmlive.net",
  "bozztv.com",
  "brightmeltech.in",
  "castmaxcloud.com",
  "christianworldmedia.com",
  "cloudlive24.com",
  "cloudstream4k.com",
  "cloudvu.in",
  "d6-pro.com",
  "dainikayodhyatimes.com",
  "dets.fun",
  "dureshtech.com",
  "e2is.in",
  "ebs.co.kr",
  "emisoras.tv",
  "getpublica.com",
  "gpcdn.net",
  "indiamatrix.in",
  "inet.moe",
  "ipcloud.live",
  "iplive.xyz",
  "iptelevishion.com",
  "jaytelfibernet.com",
  "ktismaservers.in",
  "lanevservices.in",
  "live-stream.in",
  "liveserv.in",
  "livestreamtv.ca",
  "maduraiiptv.in",
  "mathatv.in",
  "media9news.com",
  "mintv.in",
  "mux.dev",
  "mydictionary.in",
  "mystreams.in",
  "nellaiiptv.com",
  "news21.cloud",
  "newsliveindia.com",
  "newsmpd.com",
  "nijamtv.org",
  "notvstream.in",
  "nstv.co.in",
  "olidigital.in",
  "onecloudlive.in",
  "pbskids.org",
  "phoenixcreations.online",
  "playit.plus",
  "primestream.in",
  "publictvtelugu.co.in",
  "radioca.st",
  "rcserver.in",
  "reshyatv.in",
  "ridsys.in",
  "rojatv.cloud",
  "royalstarindia.co.in",
  "rtmphub.in",
  "sanplayout.xyz",
  "sharsolution.in",
  "shashwatha.com",
  "shivaganeshtelicom.in",
  "singamcloud.in",
  "skygo.mn",
  "sofast.tv",
  "srvif.com",
  "sscloud7.com",
  "sscloud7.in",
  "streambox24.in",
  "streambridge.link",
  "streamezy.in",
  "streamlock.net",
  "streamwell.in",
  "tamilstream.in",
  "tamilstreams.com",
  "thendraltv.in",
  "thewebworld.in",
  "toponlinetv.com",
  "tulix.tv",
  "vaanivisuals.in",
  "vantagetv.co.uk",
  "vdopanel.com",
  "vercel.app",
  "vezhamugam.com",
  "vvsolutions-server11.in",
  "vvsolutions-server12.in",
  "vvsolutions-server14.in",
  "vvsolutions-server15.in",
  "vvsolutions.in",
  "wiseplayout.com",
  "wmsdigital.in",
  "wurl.tv",
  "zillarbarta.com",
];

const EXTRA_PUBLIC_STREAM_IPS = new Set([
  "103.110.236.141",
  "103.161.31.77",
  "103.186.231.25",
  "103.87.105.51",
  "112.133.198.71",
  "117.247.192.123",
  "120.138.14.16",
  "122.165.249.163",
  "147.93.29.33",
  "198.144.149.206",
  "217.216.79.247",
  "27.124.71.27",
]);

/**
 * Hosts the proxy may fetch at all: Jio, plus the third-party CDNs extra (non-Jio) channels stream
 * from. Without this, `/seg?u=https://anything` would reach the LAN / cloud metadata and stream the
 * answer back. Third-party hosts only ever get an extra channel's own headers.
 */
export function isJioUpstream(raw: string): boolean {
  if (isJioHost(raw)) return true;
  let u: URL;
  try {
    u = assertSafeExternalUrl(raw);
  } catch {
    return false;
  }
  const h = u.hostname.toLowerCase();
  if (EXTRA_PUBLIC_STREAM_IPS.has(h)) return true;
  return EXTRA_UPSTREAM_DOMAINS.some((d) => h === d || h.endsWith(`.${d}`));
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

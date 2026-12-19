import type { EpgProgram } from "./extraCatalog";

export const DEFAULT_XMLTV_REFRESH_MINUTES = 30;
export const XMLTV_REFRESH_INTERVAL_MS = DEFAULT_XMLTV_REFRESH_MINUTES * 60_000;

export function normalizeXmltvRefreshMinutes(value: unknown): number {
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(n)) return DEFAULT_XMLTV_REFRESH_MINUTES;
  return Math.min(1440, Math.max(1, Math.round(n)));
}

export function parseXmltvDate(s: string): number {
  const m = /^(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})(?:\s*([+-]\d{4}))?/.exec(s.trim());
  if (!m) return 0;
  let ms = Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6]);
  if (m[7]) {
    const sign = m[7][0] === "-" ? -1 : 1;
    ms -= sign * (+m[7].slice(1, 3) * 60 + +m[7].slice(3, 5)) * 60000;
  }
  return ms;
}

export function decodeXml(s: string): string {
  return s
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&amp;/g, "&")
    .trim();
}

/** Decompresses gzip payloads using the Web Streams API (`DecompressionStream`), otherwise decodes UTF-8 directly. */
export async function decodeXmltvPayload(buf: ArrayBuffer): Promise<string> {
  const bytes = new Uint8Array(buf);
  if (bytes.length >= 2 && bytes[0] === 0x1f && bytes[1] === 0x8b) {
    const ds = new DecompressionStream("gzip");
    const stream = new Blob([bytes]).stream().pipeThrough(ds);
    return await new Response(stream).text();
  }
  return new TextDecoder("utf-8").decode(bytes);
}

/** Parses XMLTV `<programme>` entries within the active -3h..+24h window, keyed by channel ID. */
export function parseXmltvText(text: string): Map<string, EpgProgram[]> {
  const map = new Map<string, EpgProgram[]>();
  const now = Date.now();
  const past = now - 3 * 3600_000;
  const future = now + 24 * 3600_000;
  const re = /<programme\b([^>]*)>([\s\S]*?)<\/programme>/g;
  let mm: RegExpExecArray | null;
  while ((mm = re.exec(text))) {
    const attrs = mm[1];
    const body = mm[2];
    const ch = /channel="([^"]+)"/.exec(attrs)?.[1];
    if (!ch) continue;
    const start = parseXmltvDate(/start="([^"]+)"/.exec(attrs)?.[1] ?? "");
    const stop = parseXmltvDate(/stop="([^"]+)"/.exec(attrs)?.[1] ?? "");
    if (!start || !stop || stop < past || start > future) continue;
    const title = decodeXml(/<title[^>]*>([\s\S]*?)<\/title>/.exec(body)?.[1] ?? "");
    if (!title) continue;
    const description = decodeXml(/<desc[^>]*>([\s\S]*?)<\/desc>/.exec(body)?.[1] ?? "");
    const iconRaw = decodeXml(/<icon\b[^>]*src="([^"]+)"/i.exec(body)?.[1] ?? "");
    const poster = /^https?:\/\//i.test(iconRaw) ? iconRaw : undefined;
    const epRaw = /<episode-num\b[^>]*>(\d+)<\/episode-num>/i.exec(body)?.[1];
    const episodeNum = epRaw && Number(epRaw) > 0 ? Number(epRaw) : undefined;
    const ratingRaw = decodeXml(
      /<rating\b[^>]*>[\s\S]*?<value>([\s\S]*?)<\/value>[\s\S]*?<\/rating>/i.exec(body)?.[1] ?? ""
    );
    const rating = ratingRaw || undefined;
    const arr = map.get(ch) ?? [];
    arr.push({ title, description, startMs: start, stopMs: stop, poster, episodeNum, rating });
    map.set(ch, arr);
  }
  for (const arr of map.values()) arr.sort((a, b) => a.startMs - b.startMs);
  return map;
}

import type { Channel } from "./extraCatalog";

export const V30_DATA_URL =
  "https://jiotv.data.cdn.jio.com/apis/v3.0/getMobileChannelList/get/?os=android&devicetype=phone&usertype=tvYR7NSNn7rymo3F";
export const V31_URL =
  "https://jiotvapi.cdn.jio.com/apis/v3.1/getMobileChannelList/get/?langId=6&os=android&devicetype=phone&usertype=JIO&version=422";
export const V14_URL =
  "https://jiotvapi.cdn.jio.com/apis/v1.4/getMobileChannelList/get/?langId=6&devicetype=phone&os=android&usertype=JIO&version=422";
export const DICTIONARY_URL =
  "https://jiotvapi.cdn.jio.com/apis/v1.3/dictionary/dictionary?langId=6";

/**
 * Jio's current channel list is **v3.1** (~1200 ids, with stbChannelNumber / is_premium / plan_type).
 * The older **v1.4** list has ~100 extra ids, and almost all are dead: Zee GEC/movie channels Jio
 * dropped (403/404), STB duplicates, test feeds (PlusTest2, RedBull Cam01-03), the old Sony YAY 3507.
 *
 * v3.1 wins on shared ids; a v1.4-only id is kept ONLY if it is listed here. These are the Zee regional
 * channels that v1.5.5 made play via the HLS fallback (README changelog v1.5.5, commit f5e8a53).
 * Keep in sync with the app's `android/.../data/ChannelSources.kt`.
 */
export const V14_ONLY_ALLOWLIST: ReadonlyMap<number, string> = new Map([
  [413, "Zee Cinemalu"],
  [414, "Zee Yuva"],
  [625, "Zee Bangla"],
  [628, "Zee Tamil"],
  [722, "Zee Sarthak"],
  [1691, "Zee Classic"],
  [2256, "Zee Thirai"],
  [3051, "Zee Thirai HD"],
  [3476, "Zee Bangla Sonar"],
]);

/** JioTV language-id → name (from Jio's languageIdMapping in dictionary v1.3). */
export const JIO_LANG: Record<string, string> = {
  "1": "Hindi", "2": "Marathi", "3": "Punjabi", "4": "Urdu", "5": "Bengali", "6": "English",
  "7": "Malayalam", "8": "Tamil", "9": "Gujarati", "10": "Odia", "11": "Telugu",
  "12": "Bhojpuri", "13": "Kannada", "14": "Assamese", "15": "Nepali", "16": "French",
};

/**
 * Jio's `channelCategoryMapping` (dictionary v1.3, seen 2026-12-04), used when the dictionary fails or
 * is empty so channels never all land in "Other" (#21). Same map as Android's ChannelSources.
 */
export const FALLBACK_CATEGORIES: Record<string, string> = {
  "5": "Entertainment", "6": "Movies", "7": "Kids", "8": "Sports", "9": "Lifestyle",
  "10": "Infotainment", "11": "Religious", "12": "News", "13": "Music", "14": "Regional",
  "15": "Devotional", "16": "Business News", "17": "Educational", "18": "Shopping", "19": "Jio Darshan",
};

/** v3.1 first (wins on shared ids), then only the allow-listed v1.4-only ids. */
export function mergeChannelLists<T>(v31: Map<number, T>, v14: Map<number, T>): Map<number, T> {
  const out = new Map(v31);
  for (const [id, c] of v14) {
    if (!out.has(id) && V14_ONLY_ALLOWLIST.has(id)) out.set(id, c);
  }
  return out;
}

export function jioCatalogHeaders(userAgent = "okhttp/4.12.0"): Record<string, string> {
  return {
    "User-Agent": userAgent,
    Accept: "application/json",
    appname: "RJIL_JioTV",
    os: "android",
    devicetype: "phone",
  };
}

export async function fetchJioDictionary(userAgent = "okhttp/4.12.0", timeoutMs = 15_000): Promise<Record<string, string>> {
  try {
    const res = await fetch(DICTIONARY_URL, {
      headers: jioCatalogHeaders(userAgent),
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!res.ok) return FALLBACK_CATEGORIES;
    const map = ((await res.json()) as any)?.channelCategoryMapping;
    return map && Object.keys(map).length > 0 ? map : FALLBACK_CATEGORIES;
  } catch {
    return FALLBACK_CATEGORIES;
  }
}

export async function fetchJioChannelPage(
  url: string,
  categoryMap: Record<string, string>,
  out: Map<number, Channel>,
  userAgent = "okhttp/4.12.0",
  timeoutMs = 15_000
): Promise<void> {
  try {
    const res = await fetch(url, {
      headers: jioCatalogHeaders(userAgent),
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!res.ok) return;
    const json = (await res.json()) as any;
    const result: any[] = Array.isArray(json?.result) ? json.result : [];
    for (const c of result) {
      const id = Number(c?.channel_id);
      if (!Number.isInteger(id) || id <= 0) continue;
      if (out.has(id)) continue;
      const stb = Number(c.stbChannelNumber);
      const isDrm = c.isDrm === true || String(c.isDrm) === "true" || c.streamType === "mpd";
      const isCatchup = c.isCatchupAvailable === true || String(c.isCatchupAvailable) === "true";
      const rawLogo = typeof c.logoUrl === "string" ? c.logoUrl.trim() : "";
      const logoUrl = rawLogo
        ? /^https?:\/\//i.test(rawLogo)
          ? rawLogo
          : `https://jiotvimages.cdn.jio.com/dare_images/images/${rawLogo.replace(/^\/+/, "")}`
        : "";
      out.set(id, {
        id: String(id),
        name: String(c.channel_name || "").trim() || `Channel ${id}`,
        logoUrl,
        group: categoryMap[String(c.channelCategoryId)] ?? "Other",
        language: JIO_LANG[String(c.channelLanguageId)] ?? "Other",
        isDrm,
        isCatchup,
        channelNumber: id,
        ...(Number.isInteger(stb) && stb > 0 ? { stbNumber: stb } : {}),
        ...(c.is_premium === undefined ? {} : { isPremium: c.is_premium === true || String(c.is_premium) === "true" }),
        ...(typeof c.plan_type === "string" && c.plan_type ? { planType: c.plan_type } : {}),
      });
    }
  } catch {
    /* ignore individual page failures */
  }
}

/**
 * Fetches all JioTV channels across v3.1, v3.0 data CDN (`jiotv.data.cdn.jio.com`), and allow-listed v1.4.
 * Returns the merged map and whether at least one JioTV source responded.
 */
export async function fetchAllJioChannels(opts?: {
  userAgent?: string;
  timeoutMs?: number;
}): Promise<{ channels: Map<number, Channel>; hasJioData: boolean }> {
  const userAgent = opts?.userAgent ?? "okhttp/4.12.0";
  const timeoutMs = opts?.timeoutMs ?? 15_000;
  const categoryMap = await fetchJioDictionary(userAgent, timeoutMs);
  const v30 = new Map<number, Channel>();
  const v31 = new Map<number, Channel>();
  const v14 = new Map<number, Channel>();

  await Promise.all([
    fetchJioChannelPage(V30_DATA_URL, categoryMap, v30, userAgent, timeoutMs),
    fetchJioChannelPage(V31_URL, categoryMap, v31, userAgent, timeoutMs),
    fetchJioChannelPage(V14_URL, categoryMap, v14, userAgent, timeoutMs),
  ]);

  const merged = mergeChannelLists(v31, v14);
  for (const [id, ch] of v30) {
    if (!merged.has(id)) merged.set(id, ch);
  }
  return {
    channels: merged,
    hasJioData: v30.size > 0 || v31.size > 0 || v14.size > 0,
  };
}

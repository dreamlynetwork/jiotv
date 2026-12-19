import { jio } from "../config";
import { getExtraChannels } from "./extraChannels";
import type { Channel } from "./extraCatalog";
import {
  FALLBACK_CATEGORIES,
  fetchAllJioChannels,
  mergeChannelLists,
  V14_ONLY_ALLOWLIST,
} from "./jioCatalog";

export type { Channel };
export { FALLBACK_CATEGORIES, mergeChannelLists, V14_ONLY_ALLOWLIST };

const CHANNEL_TTL_MS = 24 * 60 * 60 * 1000;
const RETRY_TTL_MS = 5 * 60 * 1000;
let cache: { at: number; hasJioData: boolean; channels: Channel[] } | null = null;

export function invalidateChannelsCache(): void {
  cache = null;
}

/**
 * Fetches all JioTV channels (v3.1 + v3.0 data CDN + allow-listed v1.4) and merges extra/custom M3U channels.
 * If JioTV is temporarily unreachable, caches the fallback list for only 5 minutes so full JioTV channels
 * appear automatically as soon as the API responds.
 */
export async function getChannels(force = false): Promise<Channel[]> {
  const ttl = cache?.hasJioData ? CHANNEL_TTL_MS : RETRY_TTL_MS;
  if (!force && cache && Date.now() - cache.at < ttl) return cache.channels;

  const { channels: merged, hasJioData } = await fetchAllJioChannels({
    userAgent: jio.USER_AGENT,
    timeoutMs: 15_000,
  });

  // Merge high-availability live extra channels (Zee, Star Sports, Sony Sports & Entertainment, custom M3U)
  try {
    const extraChannels = await getExtraChannels();
    for (const ec of extraChannels) {
      merged.set(ec.channelNumber, ec);
    }
  } catch (err) {
    console.warn("[channels] failed to load extra channels:", (err as Error).message);
  }

  if (merged.size === 0) {
    if (cache) return cache.channels; // serve stale on a transient failure
    return [];
  }
  const channels = [...merged.values()].sort((a, b) => a.channelNumber - b.channelNumber);
  cache = { at: Date.now(), hasJioData, channels };
  return channels;
}

import fs from "node:fs";
import path from "node:path";
import { config } from "../config";
import type { AuthData } from "../jio/types";
import { ensureDataDirWritable } from "./dataDir";

/**
 * File-backed JSON store (replaces native better-sqlite3 for portability in serverless/container
 * environments while persisting credentials, favorites, access codes, and stream modes across restarts).
 */
ensureDataDirWritable();

export interface StoredCredentials extends AuthData {
  mobile: string;
  updatedAt: number;
}

export interface AccessCode {
  code: string;
  name: string;
  createdAt: number;
}

export type StreamMode = "hls" | "drm";

interface StoreSnapshot {
  credentials: StoredCredentials | null;
  favorites: string[];
  codes: AccessCode[];
  streamModes: Record<string, StreamMode>;
}

function storePath(): string {
  const dir = process.env.DATA_DIR ? path.resolve(process.env.DATA_DIR) : config.dataDir;
  return path.join(dir, "store.json");
}

let loadedPath = "";
let storedCredentials: StoredCredentials | null = null;
const favoritesSet = new Set<string>();
const accessCodesMap = new Map<string, AccessCode>();
const streamModesMap = new Map<string, StreamMode>();

function ensureLoaded(): void {
  const p = storePath();
  if (loadedPath === p) return;
  loadedPath = p;
  storedCredentials = null;
  favoritesSet.clear();
  accessCodesMap.clear();
  streamModesMap.clear();
  try {
    const raw = fs.readFileSync(p, "utf8");
    const parsed = JSON.parse(raw) as Partial<StoreSnapshot>;
    if (parsed.credentials && parsed.credentials.ssoToken) {
      storedCredentials = parsed.credentials;
    }
    if (Array.isArray(parsed.favorites)) {
      for (const id of parsed.favorites) {
        if (typeof id === "string" && id) favoritesSet.add(id);
      }
    }
    if (Array.isArray(parsed.codes)) {
      for (const item of parsed.codes) {
        if (item && typeof item.code === "string" && item.code) {
          accessCodesMap.set(item.code, {
            code: item.code,
            name: typeof item.name === "string" ? item.name : "TV",
            createdAt: Number(item.createdAt) || 0,
          });
        }
      }
    }
    if (parsed.streamModes && typeof parsed.streamModes === "object") {
      for (const [id, mode] of Object.entries(parsed.streamModes)) {
        if (mode === "hls" || mode === "drm") streamModesMap.set(id, mode);
      }
    }
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code !== "ENOENT") {
      console.warn("[store] could not load store.json:", (err as Error).message);
    }
  }
}

function persist(): void {
  const p = storePath();
  const snapshot: StoreSnapshot = {
    credentials: storedCredentials,
    favorites: [...favoritesSet],
    codes: [...accessCodesMap.values()],
    streamModes: Object.fromEntries(streamModesMap.entries()),
  };
  try {
    fs.mkdirSync(path.dirname(p), { recursive: true });
    const tmp = `${p}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(snapshot, null, 2), { mode: 0o600 });
    fs.renameSync(tmp, p);
  } catch (err) {
    console.warn("[store] could not persist store.json:", (err as Error).message);
  }
}

ensureLoaded();

export function getStoredCredentials(): StoredCredentials | null {
  ensureLoaded();
  if (!storedCredentials || !storedCredentials.ssoToken) return null;
  return { ...storedCredentials };
}

/** Persists credentials, stamping updatedAt with the caller-provided epoch millis. */
export function saveCredentials(auth: AuthData, mobile: string, nowMs: number): void {
  ensureLoaded();
  storedCredentials = {
    mobile: mobile ?? "",
    ssoToken: auth.ssoToken ?? "",
    authToken: auth.authToken ?? "",
    refreshToken: auth.refreshToken ?? "",
    crmid: auth.crmid ?? "",
    uniqueId: auth.uniqueId ?? "",
    deviceId: auth.deviceId ?? "",
    userId: auth.userId ?? "",
    updatedAt: nowMs,
  };
  persist();
}

/** Updates only the tokens (keeps mobile), stamping updatedAt. Used by the refresh scheduler. */
export function updateTokens(auth: AuthData, nowMs: number): void {
  ensureLoaded();
  const existing = getStoredCredentials();
  saveCredentials(auth, existing?.mobile ?? "", nowMs);
}

export function clearCredentials(): void {
  ensureLoaded();
  storedCredentials = null;
  persist();
}

// ── Favorites (shared across all TVs + the web player) ──
export function getFavorites(): string[] {
  ensureLoaded();
  return [...favoritesSet];
}

/** Toggles a favorite and returns the new state (true = now favorited). */
export function toggleFavorite(channelId: string): boolean {
  ensureLoaded();
  if (favoritesSet.has(channelId)) {
    favoritesSet.delete(channelId);
    persist();
    return false;
  }
  favoritesSet.add(channelId);
  persist();
  return true;
}

/** Replaces the whole favorites set (used by a TV pushing its local set up). */
export function setFavorites(ids: string[]): void {
  ensureLoaded();
  favoritesSet.clear();
  for (const id of ids) favoritesSet.add(id);
  persist();
}

// ── TV access codes (named, short; any valid code lets a TV pull credentials) ──
export function listCodes(): AccessCode[] {
  ensureLoaded();
  return [...accessCodesMap.values()].sort((a, b) => a.createdAt - b.createdAt);
}

export function hasCode(code: string): boolean {
  ensureLoaded();
  return !!code && accessCodesMap.has(code);
}

export function addCode(name: string, code: string, nowMs: number): void {
  ensureLoaded();
  accessCodesMap.set(code, { code, name, createdAt: nowMs });
  persist();
}

export function deleteCode(code: string): void {
  ensureLoaded();
  if (accessCodesMap.delete(code)) persist();
}

// ── Learned stream modes (what the proxy found on a channel's first live play) ──
export function saveStreamMode(channelId: string, mode: StreamMode, _nowMs: number): void {
  ensureLoaded();
  if (streamModesMap.get(channelId) === mode) return;
  streamModesMap.set(channelId, mode);
  persist();
}

export function getStreamMode(channelId: string): StreamMode | null {
  ensureLoaded();
  return streamModesMap.get(channelId) ?? null;
}

/** Channel ids known to need Widevine (their non-DRM HLS was dead or missing when last played). */
export function getDrmOnlyChannelIds(): Set<string> {
  ensureLoaded();
  const out = new Set<string>();
  for (const [id, mode] of streamModesMap.entries()) {
    if (mode === "drm") out.add(id);
  }
  return out;
}

/** No-op graceful shutdown hook for the JSON store. */
export function closeDb(): void {
  // Atomic writes already flush on each mutation.
}

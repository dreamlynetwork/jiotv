import type { AuthData } from "../jio/types";
import { ensureDataDirWritable } from "./dataDir";

/**
 * In-memory store (replaces native better-sqlite3 for portability in serverless/container environments).
 * State is kept in memory for the lifetime of the server process.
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

let storedCredentials: StoredCredentials | null = null;
const favoritesSet = new Set<string>();
const accessCodesMap = new Map<string, AccessCode>();
const streamModesMap = new Map<string, StreamMode>();

export function getStoredCredentials(): StoredCredentials | null {
  if (!storedCredentials || !storedCredentials.ssoToken) return null;
  return { ...storedCredentials };
}

/** Persists credentials, stamping updatedAt with the caller-provided epoch millis. */
export function saveCredentials(auth: AuthData, mobile: string, nowMs: number): void {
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
}

/** Updates only the tokens (keeps mobile), stamping updatedAt. Used by the refresh scheduler. */
export function updateTokens(auth: AuthData, nowMs: number): void {
  const existing = getStoredCredentials();
  saveCredentials(auth, existing?.mobile ?? "", nowMs);
}

export function clearCredentials(): void {
  storedCredentials = null;
}

// ── Favorites (shared across all TVs + the web player) ──
export function getFavorites(): string[] {
  return [...favoritesSet];
}

/** Toggles a favorite and returns the new state (true = now favorited). */
export function toggleFavorite(channelId: string): boolean {
  if (favoritesSet.has(channelId)) {
    favoritesSet.delete(channelId);
    return false;
  }
  favoritesSet.add(channelId);
  return true;
}

/** Replaces the whole favorites set (used by a TV pushing its local set up). */
export function setFavorites(ids: string[]): void {
  favoritesSet.clear();
  for (const id of ids) favoritesSet.add(id);
}

// ── TV access codes (named, short; any valid code lets a TV pull credentials) ──
export function listCodes(): AccessCode[] {
  return [...accessCodesMap.values()].sort((a, b) => a.createdAt - b.createdAt);
}

export function hasCode(code: string): boolean {
  return !!code && accessCodesMap.has(code);
}

export function addCode(name: string, code: string, nowMs: number): void {
  accessCodesMap.set(code, { code, name, createdAt: nowMs });
}

export function deleteCode(code: string): void {
  accessCodesMap.delete(code);
}

// ── Learned stream modes (what the proxy found on a channel's first live play) ──
export function saveStreamMode(channelId: string, mode: StreamMode, _nowMs: number): void {
  if (streamModesMap.get(channelId) === mode) return;
  streamModesMap.set(channelId, mode);
}

export function getStreamMode(channelId: string): StreamMode | null {
  return streamModesMap.get(channelId) ?? null;
}

/** Channel ids known to need Widevine (their non-DRM HLS was dead or missing when last played). */
export function getDrmOnlyChannelIds(): Set<string> {
  const out = new Set<string>();
  for (const [id, mode] of streamModesMap.entries()) {
    if (mode === "drm") out.add(id);
  }
  return out;
}

/** No-op graceful shutdown hook for the in-memory store. */
export function closeDb(): void {
  // In-memory store needs no file handle cleanup.
}

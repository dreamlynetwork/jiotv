import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { config } from "../config";
import {
  getCustomPlaylists,
  saveCustomPlaylists,
  type CustomPlaylistEntry,
} from "../store/settings";
import { assertSafeExternalUrl } from "../util/safeUrl";
import { parseM3u } from "./extraCatalog";

export const MAX_PLAYLIST_BYTES = 5 * 1024 * 1024; // 5 MB safety limit
const FETCH_TIMEOUT_MS = 15_000;
const MAX_REDIRECTS = 3;

function playlistDir(): string {
  return path.resolve(config.dataDir, "custom_playlists");
}

function isValidPlaylistId(id: string): boolean {
  return /^[a-f0-9-]{8,64}$/i.test(id);
}

function resolvePlaylistFilePath(id: string): string {
  if (!isValidPlaylistId(id)) {
    throw new Error("Invalid playlist ID");
  }
  const baseDir = playlistDir();
  const resolved = path.resolve(baseDir, `${id}.m3u`);
  if (!resolved.startsWith(baseDir + path.sep)) {
    throw new Error("Invalid playlist file path");
  }
  return resolved;
}

function sanitizePlaylistName(raw: string | undefined, fallback: string): string {
  const cleaned = (raw ?? "").replace(/[\u0000-\u001f\u007f]/g, "").trim();
  return (cleaned || fallback).slice(0, 80);
}

function sanitizeDisplayFileName(raw: string | undefined): string {
  const base = path.basename((raw ?? "playlist.m3u").replace(/\\/g, "/")).replace(/[\u0000-\u001f\u007f]/g, "").trim();
  return (base || "playlist.m3u").slice(0, 100);
}

function countPlaylistChannels(content: string): number {
  return parseM3u(content, { nextId: 20_000 }).length;
}

function writePlaylistFile(id: string, content: string): void {
  const dir = playlistDir();
  fs.mkdirSync(dir, { recursive: true });
  const target = resolvePlaylistFilePath(id);
  const tmp = `${target}.tmp`;
  fs.writeFileSync(tmp, content, { encoding: "utf8", mode: 0o600 });
  fs.renameSync(tmp, target);
}

function deletePlaylistFile(id: string): void {
  try {
    const target = resolvePlaylistFilePath(id);
    if (fs.existsSync(target)) fs.unlinkSync(target);
  } catch {
    // ignore missing or already-removed file
  }
}

async function readResponseWithLimit(res: Response, limitBytes: number): Promise<string> {
  const contentLength = Number(res.headers.get("content-length") ?? "0");
  if (Number.isFinite(contentLength) && contentLength > limitBytes) {
    throw new Error("Playlist file is larger than 5 MB.");
  }
  if (!res.body) return "";
  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value) continue;
      total += value.byteLength;
      if (total > limitBytes) {
        await reader.cancel();
        throw new Error("Playlist file is larger than 5 MB.");
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  return Buffer.concat(chunks.map((c) => Buffer.from(c))).toString("utf8");
}

export async function fetchSafePlaylistText(rawUrl: string): Promise<string> {
  let currentUrl = assertSafeExternalUrl(rawUrl).toString();
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    const res = await fetch(currentUrl, {
      redirect: "manual",
      headers: {
        "User-Agent": "Mozilla/5.0",
        Accept: "audio/x-mpegurl, application/vnd.apple.mpegurl, text/plain, */*",
      },
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    });
    const loc = res.headers.get("location");
    if (res.status >= 300 && res.status < 400 && loc) {
      if (hop === MAX_REDIRECTS) {
        throw new Error("Too many redirects while fetching playlist URL.");
      }
      const next = new URL(loc, currentUrl).toString();
      currentUrl = assertSafeExternalUrl(next).toString();
      continue;
    }
    if (!res.ok) {
      throw new Error(`Playlist URL returned HTTP ${res.status}.`);
    }
    return readResponseWithLimit(res, MAX_PLAYLIST_BYTES);
  }
  throw new Error("Failed to download playlist.");
}

export function listCustomPlaylists(): CustomPlaylistEntry[] {
  return getCustomPlaylists();
}

export async function addCustomPlaylistUrl(input: { name?: string; url?: string }): Promise<CustomPlaylistEntry> {
  const trimmedUrl = (input.url ?? "").trim();
  if (!trimmedUrl) throw new Error("Enter an M3U playlist URL.");
  const validated = assertSafeExternalUrl(trimmedUrl);
  const content = await fetchSafePlaylistText(validated.toString());
  const channelCount = countPlaylistChannels(content);
  if (channelCount === 0) {
    throw new Error("No valid http(s) stream channels were found in that M3U playlist.");
  }

  let defaultName = validated.hostname;
  try {
    const lastSeg = path.basename(validated.pathname).replace(/\.(m3u8?|txt)$/i, "");
    if (lastSeg) defaultName = lastSeg;
  } catch {
    // keep hostname fallback
  }

  const entry: CustomPlaylistEntry = {
    id: crypto.randomUUID(),
    name: sanitizePlaylistName(input.name, defaultName),
    type: "url",
    url: validated.toString(),
    channelCount,
    lastSync: Date.now(),
    status: "ready",
  };
  writePlaylistFile(entry.id, content);
  const list = getCustomPlaylists();
  list.push(entry);
  saveCustomPlaylists(list);
  return entry;
}

export function uploadCustomPlaylistFile(input: {
  name?: string;
  fileName?: string;
  content?: string;
}): CustomPlaylistEntry {
  if (typeof input.content !== "string") {
    throw new Error("Select an M3U playlist file to upload.");
  }
  const bytes = Buffer.byteLength(input.content, "utf8");
  if (bytes === 0) {
    throw new Error("The selected playlist file is empty.");
  }
  if (bytes > MAX_PLAYLIST_BYTES) {
    throw new Error("Playlist file is larger than 5 MB.");
  }

  const channelCount = countPlaylistChannels(input.content);
  if (channelCount === 0) {
    throw new Error("No valid http(s) stream channels were found in the uploaded file.");
  }

  const safeFile = sanitizeDisplayFileName(input.fileName);
  const defaultName = safeFile.replace(/\.(m3u8?|txt)$/i, "") || "Uploaded playlist";

  const entry: CustomPlaylistEntry = {
    id: crypto.randomUUID(),
    name: sanitizePlaylistName(input.name, defaultName),
    type: "file",
    fileName: safeFile,
    channelCount,
    lastSync: Date.now(),
    status: "ready",
  };
  writePlaylistFile(entry.id, input.content);
  const list = getCustomPlaylists();
  list.push(entry);
  saveCustomPlaylists(list);
  return entry;
}

export function removeCustomPlaylist(id: string): boolean {
  if (!isValidPlaylistId(id)) {
    throw new Error("Invalid playlist ID");
  }
  const list = getCustomPlaylists();
  const idx = list.findIndex((p) => p.id === id);
  if (idx < 0) return false;
  list.splice(idx, 1);
  saveCustomPlaylists(list);
  deletePlaylistFile(id);
  return true;
}

export async function refreshCustomPlaylists(): Promise<{
  playlists: CustomPlaylistEntry[];
  updated: number;
  failed: number;
}> {
  const list = getCustomPlaylists();
  let updated = 0;
  let failed = 0;
  for (const entry of list) {
    if (entry.type !== "url" || !entry.url) continue;
    try {
      const content = await fetchSafePlaylistText(entry.url);
      const count = countPlaylistChannels(content);
      if (count === 0) {
        throw new Error("No valid http(s) stream channels found.");
      }
      writePlaylistFile(entry.id, content);
      entry.channelCount = count;
      entry.lastSync = Date.now();
      entry.status = "ready";
      delete entry.error;
      updated++;
    } catch (err) {
      entry.status = "error";
      entry.error = (err as Error).message || "Refresh failed";
      failed++;
    }
  }
  saveCustomPlaylists(list);
  return { playlists: list, updated, failed };
}

export function loadCustomPlaylistTexts(): string[] {
  const out: string[] = [];
  for (const entry of getCustomPlaylists()) {
    try {
      const target = resolvePlaylistFilePath(entry.id);
      if (fs.existsSync(target)) {
        const text = fs.readFileSync(target, "utf8");
        if (text.trim()) out.push(text);
      }
    } catch {
      // ignore unreadable entry
    }
  }
  return out;
}

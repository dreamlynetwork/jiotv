// Thin API client for the JTV server. Uses same-origin routes by default, or VITE_API_BASE when configured.
export const API_BASE = (import.meta.env.VITE_API_BASE ?? "").replace(/\/+$/, "");

export function apiUrl(path: string): string {
  const norm = path.startsWith("/") ? path : `/${path}`;
  return API_BASE ? `${API_BASE}${norm}` : norm;
}

export interface Channel {
  id: string;
  name: string;
  logoUrl: string;
  group: string;
  language: string;
  isDrm: boolean;
  channelNumber: number;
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

export interface PlaybackInfo {
  channelId: string;
  isMpd: boolean;
  manifestUrl: string;
  hasDrm: boolean;
  licenseKey?: string;
  licenseServerUrl?: string;
  entitled: boolean;
  sources?: PlaybackSource[];
}

export interface EpgProgram {
  title: string;
  description: string;
  startMs: number;
  stopMs: number;
  srno?: string;
  showId?: string;
  showtime?: string;
  catchup?: boolean;
  poster?: string;
  episodeNum?: number;
  rating?: string;
}

export interface AccessCode {
  code: string;
  name: string;
  createdAt: number;
}

async function req<T>(path: string, init?: RequestInit): Promise<T> {
  // Only advertise a JSON content-type when we actually send a body. A bodyless request (e.g. DELETE)
  // with `Content-Type: application/json` makes Fastify reject the empty body with a 400 — which is why
  // deleting access codes from the dashboard failed while curl (no content-type) worked.
  const headers: Record<string, string> = { ...((init?.headers as Record<string, string>) ?? {}) };
  if (init?.body != null) headers["Content-Type"] = "application/json";
  const res = await fetch(apiUrl(path), {
    ...init,
    headers,
    credentials: API_BASE ? "include" : "same-origin",
  });
  const ct = (res.headers.get("content-type") ?? "").toLowerCase();
  const isHtml = ct.includes("text/html") || ct.includes("application/xhtml+xml");
  const text = await res.text();
  let parsed: any = undefined;
  if (text && !isHtml) {
    try {
      parsed = JSON.parse(text);
    } catch {
      parsed = undefined;
    }
  }
  if (!res.ok) throw new Error(parsed?.error ?? `HTTP ${res.status}`);
  if (isHtml) {
    throw new Error("API returned HTML instead of JSON — check Cloudflare Pages Functions or VITE_API_BASE.");
  }
  if (text.trim() && parsed === undefined) {
    throw new Error("Server returned a non-JSON response.");
  }
  return (parsed ?? {}) as T;
}

/** Crash / ANR report uploaded by a TV app (already redacted). */
export interface ProblemReport {
  id: string; kind: string; at: number; receivedAt: number;
  appVersion: string; device: string; android: string; text: string;
}

export interface CustomPlaylist {
  id: string;
  name: string;
  type: "url" | "file";
  url?: string;
  fileName?: string;
  channelCount: number;
  lastSync: number;
  status?: string;
  error?: string;
}

export const api = {
  status: () => req<{ ok: boolean; hasCredentials: boolean }>("/api/status"),
  setupState: () => req<{ needsSetup: boolean; authEnabled: boolean }>("/api/setup/state"),
  setup: (body: { password?: string; disableAuth?: boolean }) =>
    req<{ ok: boolean }>("/api/setup", { method: "POST", body: JSON.stringify(body) }),
  setPassword: (password: string) => req("/api/admin/set-password", { method: "POST", body: JSON.stringify({ password }) }),
  disableAuth: () => req("/api/admin/disable-auth", { method: "POST", body: "{}" }),
  codes: () => req<{ codes: AccessCode[] }>("/api/admin/codes"),
  addCode: (body: { name: string; code?: string; length?: number }) =>
    req<{ code: string; name: string }>("/api/admin/codes", { method: "POST", body: JSON.stringify(body) }),
  deleteCode: (code: string) => req(`/api/admin/codes/${encodeURIComponent(code)}`, { method: "DELETE" }),
  reports: () => req<{ reports: ProblemReport[] }>("/api/admin/reports"),
  deleteReport: (id: string) => req(`/api/admin/reports/${encodeURIComponent(id)}`, { method: "DELETE" }),
  https: () => req<{ httpsPort: number; hasCert: boolean }>("/api/admin/https"),
  regenerateHttps: () => req<{ ok: boolean; note: string }>("/api/admin/https/regenerate", { method: "POST", body: "{}" }),
  epgConfig: () => req<{ mode: "native" | "xmltv"; url: string; refreshMinutes: number; status: string; lastSync: number; channels: number }>("/api/admin/epg"),
  setEpgConfig: (mode: "native" | "xmltv", url: string, refreshMinutes?: number) =>
    req("/api/admin/epg", { method: "POST", body: JSON.stringify({ mode, url, ...(refreshMinutes !== undefined ? { refreshMinutes } : {}) }) }),
  refreshEpg: () => req<{ ok: boolean; status: string; channels: number }>("/api/admin/epg/refresh", { method: "POST", body: "{}" }),
  customPlaylists: () => req<{ playlists: CustomPlaylist[] }>("/api/admin/playlists"),
  addPlaylistUrl: (name: string, url: string) =>
    req<{ ok: boolean; playlist: CustomPlaylist; playlists: CustomPlaylist[] }>("/api/admin/playlists", {
      method: "POST",
      body: JSON.stringify({ name, url }),
    }),
  uploadPlaylist: (name: string, fileName: string, content: string) =>
    req<{ ok: boolean; playlist: CustomPlaylist; playlists: CustomPlaylist[] }>("/api/admin/playlists/upload", {
      method: "POST",
      body: JSON.stringify({ name, fileName, content }),
    }),
  refreshPlaylists: () =>
    req<{ ok: boolean; playlists: CustomPlaylist[]; updated: number; failed: number }>("/api/admin/playlists/refresh", {
      method: "POST",
      body: "{}",
    }),
  deletePlaylist: (id: string) =>
    req<{ ok: boolean; playlists: CustomPlaylist[] }>(`/api/admin/playlists/${encodeURIComponent(id)}`, {
      method: "DELETE",
    }),
  adminStatus: () => req<{ loggedIn: boolean; mobile: string; updatedAt: number; crmid: string; userId: string; uniqueId: string; deviceId: string; hasRefreshToken: boolean }>("/api/admin/status"),
  login: (password: string) => req("/api/admin/login", { method: "POST", body: JSON.stringify({ password }) }),
  logout: () => req("/api/admin/logout", { method: "POST", body: "{}" }),
  sendOtp: (mobile: string) => req("/api/login/otp/send", { method: "POST", body: JSON.stringify({ mobile }) }),
  verifyOtp: (mobile: string, otp: string) =>
    req("/api/login/otp/verify", { method: "POST", body: JSON.stringify({ mobile, otp }) }),
  refresh: () => req("/api/admin/refresh", { method: "POST", body: "{}" }),
  logoutJio: () => req("/api/admin/logout-jio", { method: "POST", body: "{}" }),
  channels: () => req<{ channels: Channel[] }>("/api/channels"),
  playInfo: (id: string) => req<PlaybackInfo>(`/api/play/${encodeURIComponent(id)}`),
  epg: (id: string) => req<{ programs: EpgProgram[] }>(`/api/epg/${encodeURIComponent(id)}`),
  favorites: () => req<{ ids: string[] }>("/api/favorites"),
  toggleFavorite: (id: string) =>
    req<{ favorited: boolean }>(`/api/favorites/${encodeURIComponent(id)}/toggle`, { method: "POST", body: "{}" }),
};

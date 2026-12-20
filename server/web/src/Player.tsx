import { useEffect, useMemo, useRef, useState, useCallback } from "react";
import { createPortal } from "react-dom";
import { useParams, useNavigate } from "react-router-dom";
import shaka from "shaka-player/dist/shaka-player.compiled";
import Hls from "hls.js";
import { api, apiUrl, type Channel, type EpgProgram, type PlaybackSource } from "./api";
import { loadChannels, cardFor, cardLanguages, feedFor, pushRecent, setPrefFeedLang, type Card } from "./channels";
import { useLangFilter } from "./lang";
import { DateTabs, daysFromPrograms, sameDay } from "./dates";
import { ChannelLogo, ProgramPreview } from "./ProgramVisuals";

/* ── watch page (player + details + catch-up + channel list) ───────────── */
const typing = (e: KeyboardEvent) => e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|SELECT|TEXTAREA)$/.test((e.target as HTMLElement)?.tagName ?? "");

export function WatchPage() {
  const { id = "" } = useParams();
  const nav = useNavigate();
  const [chs, setChs] = useState<{ all: Channel[]; cards: Card[] }>({ all: [], cards: [] });
  const [langs] = useLangFilter();
  useEffect(() => { loadChannels().then(setChs).catch(() => {}); }, []);
  const card = useMemo(() => cardFor(chs.cards, id), [chs, id]);
  const channelObj = useMemo(() => chs.all.find((c) => c.id === id) ?? card, [chs.all, card, id]);
  const name = channelObj?.name ?? `Channel ${id}`;
  useEffect(() => { if (card) pushRecent(card.id); }, [card?.id]);
  // Zapping and the side list follow the Channels page's language filter (the playing channel always stays in).
  const list = useMemo(() => chs.cards.filter((c) => c === card || langs.size === 0 || cardLanguages(c).some((l) => langs.has(l))), [chs, langs, card]);
  const open = useCallback((c: Card) => nav(`/watch/${feedFor(c)}`, { replace: true }), [nav]);

  const [programs, setPrograms] = useState<EpgProgram[]>([]);
  const [cid, setCid] = useState(id);          // live = id; catch-up = `cu.<base64>`
  const [catchTitle, setCatchTitle] = useState<string | null>(null);
  const [playingStart, setPlayingStart] = useState<number | null>(null); // null = live; else the catch-up show's startMs

  useEffect(() => { setCid(id); setCatchTitle(null); setPlayingStart(null); setPrograms([]); api.epg(id).then((r) => setPrograms(r.programs)).catch(() => setPrograms([])); }, [id]);

  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(t);
  }, []);
  const current = useMemo(() => programs.find((p) => p.startMs <= now && p.stopMs > now), [programs, now]);
  const activeProgram = useMemo(
    () => (playingStart != null ? programs.find((p) => p.startMs === playingStart) ?? current : current),
    [programs, playingStart, current]
  );
  const nextProgram = useMemo(() => {
    const anchorMs = activeProgram?.startMs ?? now;
    return programs.find((p) => p.startMs > anchorMs) ?? null;
  }, [programs, activeProgram, now]);
  // Like the app: restart only a show that has run 2+ minutes, replayed up to a minute behind live.
  const canRestart = !catchTitle && current && now - current.startMs >= 120_000;

  const playCatchup = (p: EpgProgram, untilMs = p.stopMs) => {
    // Encode everything getStreamData needs for a Catchup request into the playback key.
    const payload = { c: id, s: p.srno ?? "", p: p.showId ?? "", b: p.startMs, e: untilMs, t: p.showtime ?? "" };
    const b64 = btoa(JSON.stringify(payload)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
    setCid(`cu.${b64}`); setCatchTitle(p.title); setPlayingStart(p.startMs);
  };
  const goLive = () => { setCid(id); setCatchTitle(null); setPlayingStart(null); };

  const currentChannelIndex = useMemo(() => list.findIndex((c) => c === card), [list, card]);
  const prevChannel = useCallback(() => {
    if (list.length <= 1) return;
    const idx = currentChannelIndex >= 0 ? currentChannelIndex : 0;
    open(list[(idx - 1 + list.length) % list.length]);
  }, [list, currentChannelIndex, open]);
  const nextChannel = useCallback(() => {
    if (list.length <= 1) return;
    const idx = currentChannelIndex >= 0 ? currentChannelIndex : 0;
    open(list[(idx + 1) % list.length]);
  }, [list, currentChannelIndex, open]);

  // Remote & Smart TV keys: ↑/↓, PgUp/PgDn, ChannelUp/Down change channel; digits jump to a channel number.
  const [digits, setDigits] = useState("");
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (typing(e) || !list.length) return;
      if (e.key === "ArrowUp" || e.key === "PageUp" || e.key === "ChannelUp" || e.key === "MediaTrackPrevious") {
        e.preventDefault();
        prevChannel();
      } else if (e.key === "ArrowDown" || e.key === "PageDown" || e.key === "ChannelDown" || e.key === "MediaTrackNext") {
        e.preventDefault();
        nextChannel();
      } else if (/^[0-9]$/.test(e.key)) setDigits((d) => (d + e.key).slice(-4));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [list.length, prevChannel, nextChannel]);
  useEffect(() => {
    if (!digits) return;
    const t = window.setTimeout(() => {
      const n = Number(digits); setDigits("");
      const hit = chs.cards.find((c) => c.channelNumber === n || c.variants?.some((v) => v.channel.channelNumber === n));
      if (!hit) return;
      const v = hit.variants?.find((x) => x.channel.channelNumber === n);
      nav(`/watch/${v ? v.channel.id : feedFor(hit)}`, { replace: true });
    }, 1200);
    return () => window.clearTimeout(t);
  }, [digits, chs, nav]);

  const [side, setSide] = useState<"guide" | "channels">(() => { try { return localStorage.getItem("watchSide") === "channels" ? "channels" : "guide"; } catch { return "guide"; } });
  const pickSide = (s: "guide" | "channels") => { setSide(s); try { localStorage.setItem("watchSide", s); } catch {} };

  return (
    <div className="p-3 sm:p-5 lg:p-6 2xl:p-8 max-w-container mx-auto">
      <div className="watch-layout grid gap-4 lg:gap-6 items-start lg:grid-cols-[minmax(0,1fr)_350px] xl:grid-cols-[minmax(0,1fr)_390px] 2xl:grid-cols-[minmax(0,1fr)_440px]">
        <div className="watch-main min-w-0">
          <button className="btn-ghost btn-sm w-fit mb-3 sm:mb-4" onClick={() => nav("/channels")}>← Channels</button>
          <div className="player-wrap">
            <PlayerBox
              cid={cid}
              title={catchTitle ? `${name} · ${catchTitle}` : name}
              logoUrl={channelObj?.logoUrl}
              channelNumber={channelObj?.channelNumber || card?.channelNumber}
              badge={digits}
              prevChannel={list.length > 1 ? prevChannel : undefined}
              nextChannel={list.length > 1 ? nextChannel : undefined}
            />
          </div>
          <div className="card mt-2 lg:mt-4">
            {/* Live channel identity: logo, channel name, and Ch number */}
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <ChannelLogo src={channelObj?.logoUrl} name={name} className="h-14 w-20 sm:h-14 sm:w-24" />
                <div className="min-w-0">
                  <h3 className="truncate leading-snug">{name}</h3>
                  {(channelObj?.channelNumber || card?.channelNumber) ? (
                    <div className="text-xs text-subtle mt-0.5 tabular-nums">
                      Ch {channelObj?.channelNumber || card?.channelNumber}
                    </div>
                  ) : null}
                </div>
              </div>
              <div className="flex gap-2 shrink-0">
                {canRestart && <button className="btn-secondary btn-sm" onClick={() => playCatchup(current!, Date.now() - 60_000)}>↺ Restart show</button>}
                {catchTitle && <button className="btn-secondary btn-sm" onClick={goLive}>Go live</button>}
              </div>
            </div>

            {card?.variants && (
              <div className="flex flex-wrap items-center gap-1.5 mt-3">
                <span className="text-subtle text-xs mr-1">Language</span>
                {card.variants.map((v) => (
                  <button key={v.channel.id} onClick={() => { setPrefFeedLang(v.lang); nav(`/watch/${v.channel.id}`, { replace: true }); }}
                    className={`badge ${v.channel.id === id ? "badge-accent" : "hover:bg-surface-hover cursor-pointer"}`}>{v.lang}</button>
                ))}
              </div>
            )}

            {/* Live / current program preview image, title & full details */}
            <div className="border-t border-border mt-4 pt-4 grid sm:grid-cols-[216px_1fr] gap-4 items-start">
              <ProgramPreview
                poster={activeProgram?.poster}
                title={activeProgram?.title ?? catchTitle ?? name}
                channelName={name}
                logoUrl={channelObj?.logoUrl}
                label={catchTitle ? "Catch-up" : "Live"}
              />
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-subtle tabular-nums">
                  <span className={catchTitle ? "text-accent font-semibold" : "text-error font-semibold"}>
                    {catchTitle ? "Catch-up playback" : "Live programme"}
                  </span>
                  {activeProgram && (
                    <>
                      <span>·</span>
                      <span>{fmt(activeProgram.startMs)}–{fmt(activeProgram.stopMs)}</span>
                      <span>·</span>
                      <span>{Math.max(1, Math.round((activeProgram.stopMs - activeProgram.startMs) / 60000))}m</span>
                      {activeProgram.episodeNum ? <><span>·</span><span>Ep {activeProgram.episodeNum}</span></> : null}
                      {activeProgram.rating ? <><span>·</span><span>{activeProgram.rating}</span></> : null}
                    </>
                  )}
                </div>
                <h4 className="text-base sm:text-lg font-semibold text-fg mt-1 leading-snug">
                  {activeProgram?.title ?? catchTitle ?? "Live broadcast"}
                </h4>
                <p className="text-muted text-sm mt-1.5 leading-relaxed">
                  {activeProgram?.description || "Programme details are not listed in the current guide for this broadcast."}
                </p>
                {!catchTitle && activeProgram && activeProgram.stopMs > activeProgram.startMs && (
                  <div className="progress mt-3">
                    <div
                      className="bar"
                      style={{ width: `${Math.max(0, Math.min(1, (now - activeProgram.startMs) / (activeProgram.stopMs - activeProgram.startMs))) * 100}%` }}
                    />
                  </div>
                )}
              </div>
            </div>

            {/* Next program preview image & details */}
            <div className="border-t border-border mt-4 pt-4">
              <div className="text-xs font-medium text-subtle mb-2">Up next</div>
              {nextProgram ? (
                <div className="grid sm:grid-cols-[152px_1fr] gap-3.5 items-start">
                  <ProgramPreview
                    poster={nextProgram.poster}
                    title={nextProgram.title}
                    channelName={name}
                    logoUrl={channelObj?.logoUrl}
                    label="Next"
                    compact
                  />
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-subtle tabular-nums">
                      <span>{fmt(nextProgram.startMs)}–{fmt(nextProgram.stopMs)}</span>
                      <span>·</span>
                      <span>{Math.max(1, Math.round((nextProgram.stopMs - nextProgram.startMs) / 60000))}m</span>
                      {nextProgram.episodeNum ? <><span>·</span><span>Ep {nextProgram.episodeNum}</span></> : null}
                      {nextProgram.rating ? <><span>·</span><span>{nextProgram.rating}</span></> : null}
                    </div>
                    <div className="text-sm sm:text-base font-medium text-fg mt-0.5 leading-snug">
                      {nextProgram.title}
                    </div>
                    <p className="text-muted text-xs sm:text-sm mt-1 leading-relaxed line-clamp-3">
                      {nextProgram.description || "Upcoming broadcast details are not yet published."}
                    </p>
                  </div>
                </div>
              ) : (
                <p className="text-subtle text-xs">No upcoming programme schedule available for this channel.</p>
              )}
            </div>

            <p className="text-subtle text-xs mt-4 hidden md:block">Keys: ↑/↓ channel · type a number · Space pause · ←/→ 10 s · Z zoom · F fullscreen · M mute · P picture-in-picture</p>
          </div>
        </div>

        <aside className="min-w-0 mt-4 lg:mt-11">
          <div className="flex gap-1 mb-2">
            {(["guide", "channels"] as const).map((s) => (
              <button key={s} onClick={() => pickSide(s)} className={`tab ${side === s ? "active" : ""}`}>{s === "guide" ? "Programme guide" : "Channels"}</button>
            ))}
          </div>
          {side === "guide"
            ? <ProgrammeGuide programs={programs} now={now} playingStart={playingStart} onCatchup={playCatchup} onLive={goLive} />
            : <ChannelList list={list} active={card} onPick={open} />}
        </aside>
      </div>
    </div>
  );
}

/** The channel column beside/below the player: 3-column grid on phone portrait, column list on wider screens. */
function ChannelList({ list, active, onPick }: { list: Card[]; active?: Card; onPick: (c: Card) => void }) {
  const activeRef = useRef<HTMLButtonElement>(null);
  useEffect(() => { activeRef.current?.scrollIntoView({ block: "center" }); }, [active?.id]);
  return (
    <div className="watch-channel-panel overflow-hidden rounded-lg">
      <div className="max-h-[66vh] overflow-y-auto watch-channel-list">
        {list.map((c) => {
          const on = c === active;
          return (
            <button key={c.id} ref={on ? activeRef : undefined} onClick={() => onPick(c)}
              data-active={on ? "true" : undefined}
              className="watch-channel-item min-w-0">
              <ChannelLogo src={c.logoUrl} name={c.name} className="watch-channel-logo h-9 w-14" />
              <div className="min-w-0 flex-1 w-full">
                <div className="text-xs sm:text-sm font-medium line-clamp-2 sm:truncate">{c.name}</div>
                {c.channelNumber > 0 && (
                  <div className={`watch-channel-num text-[10px] sm:text-[11px] tabular-nums mt-0.5 ${on ? "font-semibold" : ""}`}>
                    Ch {c.channelNumber}
                  </div>
                )}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function fmt(ms: number) { return new Date(ms).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }); }

/** A scannable vertical programme guide with a day picker; past shows are catch-up. The row that's
 *  actually playing (live OR a selected catch-up) is highlighted, not just the on-air show. */
function ProgrammeGuide({ programs, now, playingStart, onCatchup, onLive }: { programs: EpgProgram[]; now: number; playingStart: number | null; onCatchup: (p: EpgProgram) => void; onLive: () => void }) {
  const [day, setDay] = useState(0);
  const days = useMemo(() => daysFromPrograms(programs), [programs]);
  // If the chosen day isn't in the data (e.g. after switching channels), fall back to the newest day.
  const activeDay = days.some((d) => d.key === day) ? day : (days[0]?.key ?? 0);
  const selDate = useMemo(() => days.find((d) => d.key === activeDay)?.date ?? new Date(), [days, activeDay]);
  const dayPrograms = useMemo(() => programs.filter((p) => sameDay(p.startMs, selDate)), [programs, selDate]);
  const playingRef = useRef<HTMLButtonElement>(null);
  useEffect(() => { playingRef.current?.scrollIntoView({ block: "center" }); }, [dayPrograms.length, activeDay, playingStart]);

  return (
    <div className="card !p-0 overflow-hidden">
      <div className="px-4 py-3 border-b border-border">
        <h3 className="text-base">Programme guide</h3>
        {days.length > 1 && <div className="mt-2 overflow-x-auto no-scrollbar"><DateTabs days={days} value={activeDay} onChange={setDay} /></div>}
      </div>
      <div className="max-h-[58vh] overflow-y-auto">
        {dayPrograms.length === 0 ? (
          <div className="empty-state text-sm">No programme info for this day.</div>
        ) : dayPrograms.map((p) => {
          const isNow = p.startMs <= now && p.stopMs > now;
          const isPast = p.stopMs <= now;
          const watchingCatchup = playingStart != null;
          // The row that's actually on screen: the selected catch-up, or (when live) the on-air show.
          const isActive = watchingCatchup ? p.startMs === playingStart : isNow;
          const dur = Math.max(1, Math.round((p.stopMs - p.startMs) / 60000));
          const prog = isNow ? Math.min(1, (now - p.startMs) / (p.stopMs - p.startMs)) : 0;
          // Jio's `isCatchupAvailable` flag is unreliable (often false when catch-up actually works),
          // so we offer catch-up for every past show — the Catchup request resolves regardless.
          const canCatchup = isPast;
          const clickable = isNow || canCatchup;
          return (
            <button key={p.startMs} ref={isActive ? playingRef : undefined} disabled={!clickable}
              onClick={() => (isNow ? onLive() : onCatchup(p))}
              style={isActive ? { background: "var(--accent-soft)" } : undefined}
              className={`w-full text-left px-4 py-3 flex gap-3 border-b border-border last:border-0 transition-colors ${clickable ? "hover:bg-surface-hover cursor-pointer" : "opacity-55 cursor-default"}`}>
              <div className={`w-12 shrink-0 text-xs sm:text-sm tabular-nums ${isActive ? "text-accent font-medium" : "text-muted"}`}>{fmt(p.startMs)}</div>
              <div className="min-w-0 flex-1">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                      <span className="text-sm font-medium truncate">{p.title}</span>
                      {watchingCatchup && isActive && <span className="text-xs font-medium text-accent shrink-0">Playing</span>}
                      {isNow && <span className="text-xs font-semibold text-error shrink-0">On now</span>}
                      {canCatchup && !isActive && <span className="text-xs text-subtle shrink-0">Catch-up</span>}
                    </div>
                    <div className="text-subtle text-xs mt-0.5 tabular-nums">
                      {fmt(p.startMs)}–{fmt(p.stopMs)} · {dur}m
                      {p.episodeNum ? ` · Ep ${p.episodeNum}` : ""}
                      {p.rating ? ` · ${p.rating}` : ""}
                    </div>
                    {p.description && <p className="text-muted text-xs mt-1 line-clamp-2 leading-snug">{p.description}</p>}
                  </div>
                  {p.poster && (
                    <img
                      src={p.poster}
                      alt={p.title}
                      loading="lazy"
                      referrerPolicy="no-referrer"
                      className="w-16 aspect-video rounded object-cover bg-surface-2 border border-border shrink-0"
                      onError={(e) => ((e.currentTarget as HTMLImageElement).style.display = "none")}
                    />
                  )}
                </div>
                {isNow && <div className="progress mt-2"><div className="bar" style={{ width: `${prog * 100}%` }} /></div>}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
function langName(code: string): string {
  try { return new Intl.DisplayNames([navigator.language], { type: "language" }).of(code) ?? code; } catch { return code; }
}

/* ── embedded 16:9 player with custom controls ─────────────────────────── */
interface QualityOpt { label: string; height: number | "auto"; }
interface SubtitleOpt { id: number; label: string; }
const FIXED_QUALITY_PRESETS: QualityOpt[] = [
  { label: "Auto", height: "auto" },
  { label: "1080p", height: 1080 },
  { label: "720p", height: 720 },
  { label: "480p", height: 480 },
];
const viewModes = ["contain", "cover", "fill"] as const;
const zoomModes = ["fill", "cover", "contain"] as const;
type ZoomMode = (typeof zoomModes)[number];
const ZOOM_CLASS: Record<ZoomMode, string> = {
  fill: "object-fill",
  cover: "object-cover",
  contain: "object-contain",
};
function readZoomMode(): ZoomMode {
  try {
    const v = localStorage.getItem("zoomMode");
    if (v && (zoomModes as readonly string[]).includes(v)) return v as ZoomMode;
  } catch {}
  return "contain";
}
function readBoolPref(key: string): boolean {
  try { return localStorage.getItem(key) === "1"; } catch { return false; }
}

type LockableOrientation = ScreenOrientation & {
  lock?: (orientation: "landscape" | "landscape-primary" | "landscape-secondary" | "portrait" | "any") => Promise<void>;
  unlock?: () => void;
};

function lockLandscapeOrientation(): void {
  try {
    const orient = screen.orientation as LockableOrientation | undefined;
    orient?.lock?.("landscape")?.catch(() => {});
  } catch {}
}

function unlockOrientation(): void {
  try {
    const orient = screen.orientation as LockableOrientation | undefined;
    orient?.unlock?.();
  } catch {}
}

function PlayerBox({
  cid,
  title,
  logoUrl,
  channelNumber,
  badge,
  prevChannel,
  nextChannel,
}: {
  cid: string;
  title: string;
  logoUrl?: string;
  channelNumber?: number;
  badge?: string;
  prevChannel?: () => void;
  nextChannel?: () => void;
}) {
  const boxRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const engineRef = useRef<{ kind: "shaka" | "hls" | "native"; inst: any } | null>(null);
  const hideTimer = useRef<number | undefined>(undefined);
  const flashTimer = useRef<number | undefined>(undefined);
  const playTokenRef = useRef(0);
  const backupSourcesRef = useRef<PlaybackSource[]>([]);

  const [error, setError] = useState<string | null>(null);
  const [notEntitled, setNotEntitled] = useState(false);
  const [loading, setLoading] = useState(true);
  const [paused, setPaused] = useState(false);
  const [muted, setMuted] = useState(false);
  const [autoMuted, setAutoMuted] = useState(false);
  const [volume, setVolume] = useState(1);
  const [controls, setControls] = useState(true);
  const [menu, setMenu] = useState(false);
  const menuRef = useRef(false);
  menuRef.current = menu;
  const controlsAtDownRef = useRef<boolean>(true);
  const [hudFlash, setHudFlash] = useState<string | null>(null);
  const [zoomMode, setZoomMode] = useState<ZoomMode>(readZoomMode);
  const [lowLatency, setLowLatency] = useState<boolean>(() => readBoolPref("lowLatencyMode"));
  const lowLatencyRef = useRef(lowLatency);
  lowLatencyRef.current = lowLatency;
  const [showStreamInfo, setShowStreamInfo] = useState<boolean>(() => readBoolPref("showStreamInfo"));
  const [streamStats, setStreamStats] = useState<{ engine: string; width: number; height: number; bitrateKbps: number }>(
    { engine: "—", width: 0, height: 0, bitrateKbps: 0 }
  );
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [currentBackupSources, setCurrentBackupSources] = useState<PlaybackSource[]>([]);
  const [currentBackupIndex, setCurrentBackupIndex] = useState(0);
  const [audioLangs, setAudioLangs] = useState<string[]>([]);
  const [curLang, setCurLang] = useState("");
  const [subtitles, setSubtitles] = useState<SubtitleOpt[]>([]);
  const [curSubtitle, setCurSubtitle] = useState<number>(-1);
  const [qualities, setQualities] = useState<QualityOpt[]>([]);
  const [curQuality, setCurQuality] = useState<number | "auto">("auto");
  const [duration, setDuration] = useState(0);   // >0 only for catch-up VOD (seekable)
  const [position, setPosition] = useState(0);
  const [behind, setBehind] = useState(0);       // live: seconds behind the live edge (Jio keeps ~60 s)
  // How far behind the edge the player sits on its own (hls.js keeps ~3 segments back); only time
  // beyond this counts as "behind live". Learned while playing, reset per stream.
  const edgeGap = useRef(Infinity);
  const lag = Math.max(0, behind - (Number.isFinite(edgeGap.current) ? edgeGap.current : behind));
  const atLive = lag < 8;
  const isCatchup = cid.startsWith("cu.");
  // Live channels try Jio's Widevine version first where the browser can decrypt it: the plain stream
  // of many HD channels stops at 360p. If it fails, this channel drops back to the plain stream.
  const [hdFailed, setHdFailed] = useState<string | null>(null);

  const teardownEngine = useCallback(() => {
    const eng = engineRef.current;
    if (eng?.kind === "shaka" || eng?.kind === "hls") {
      try { eng.inst?.destroy(); } catch {}
    } else if (eng?.kind === "native" && videoRef.current) {
      videoRef.current.removeAttribute("src");
      videoRef.current.load();
    }
    engineRef.current = null;
  }, []);

  const attemptAutoPlay = useCallback((video: HTMLVideoElement, token: number) => {
    const p = video.play();
    if (!p) return;
    p.then(() => {
      if (token !== playTokenRef.current) return;
      setPaused(false);
      if (!video.muted) setAutoMuted(false);
    }).catch(() => {
      if (token !== playTokenRef.current) return;
      // Browsers frequently block unmuted autoplay on open: retry muted so playback starts immediately.
      video.muted = true;
      setMuted(true);
      setAutoMuted(true);
      video.play()
        .then(() => {
          if (token === playTokenRef.current) setPaused(false);
        })
        .catch(() => {
          if (token === playTokenRef.current) setPaused(true);
        });
    });
  }, []);

  const loadSource = useCallback(async (
    index: number,
    opts?: { sourcesList?: PlaybackSource[]; allowAutoFallback?: boolean; allowHdDrop?: boolean; direct?: boolean; geoBlocked?: boolean }
  ) => {
    const sources = opts?.sourcesList ?? backupSourcesRef.current;
    const src = sources[index];
    const video = videoRef.current;
    if (!src || !video) return;

    const token = ++playTokenRef.current;
    const allowAutoFallback = opts?.allowAutoFallback ?? false;
    const allowHdDrop = opts?.allowHdDrop ?? false;
    const directMode = opts?.direct ?? false;
    let sawGeoBlock = opts?.geoBlocked ?? false;

    teardownEngine();
    setCurrentBackupIndex(index);
    setError(null);
    setNotEntitled(false);
    setLoading(true);
    setAudioLangs([]);
    setCurLang("");
    setSubtitles([]);
    setCurSubtitle(-1);
    setQualities([]);
    setCurQuality("auto");
    setPaused(false);
    edgeGap.current = Infinity;

    const activeCid = src.channelId || cid;
    const proxied = (u: string) => apiUrl(`/api/proxy?cid=${encodeURIComponent(activeCid)}&u=${encodeURIComponent(u)}`);

    const failOrFallback = (message: string, { isNotEntitled = false, preferHdDrop = false } = {}) => {
      if (token !== playTokenRef.current) return;
      if (!directMode && sawGeoBlock && src.name === "M3U Playlist" && isDirectEligible(src.manifestUrl)) {
        void loadSource(index, {
          sourcesList: sources,
          allowAutoFallback,
          allowHdDrop: false,
          direct: true,
          geoBlocked: true,
        });
        return;
      }
      if (preferHdDrop && allowHdDrop) {
        setHdFailed(cid);
        return;
      }
      if (allowAutoFallback && index + 1 < sources.length) {
        void loadSource(index + 1, { sourcesList: sources, allowAutoFallback: true, allowHdDrop: false });
        return;
      }
      setNotEntitled(isNotEntitled);
      setError(sawGeoBlock ? "This stream is geo-blocked outside India (HTTP 403)." : message);
      setLoading(false);
    };

    // Jio handed back a paywall fallback — try backup source (e.g. M3U Playlist) before failing.
    if (!src.entitled) {
      failOrFallback("Not in your JioTV subscription", { isNotEntitled: true });
      return;
    }

    // Non-DRM HLS → hls.js (or native HLS on Safari). This is the important path: it plays over plain
    // HTTP, whereas Shaka needs the Web Crypto API (secure-context only) and fails with error 4042
    // (NO_WEB_CRYPTO_API) on a http:// LAN address.
    if (!src.isMpd && !src.hasDrm) {
      if (Hls.isSupported()) {
        const useLl = lowLatencyRef.current;
        const hls = new Hls({
          enableWorker: true,
          enableSoftwareAES: true,
          lowLatencyMode: useLl,
          liveSyncDurationCount: useLl ? 1.5 : 3,
        });
        engineRef.current = { kind: "hls", inst: hls };
        const syncTracks = () => {
          if (token !== playTokenRef.current) return;
          // Quality menu from the video levels (dedupe by height, highest first).
          const heights = Array.from(new Set((hls.levels ?? []).map((l) => l.height).filter(Boolean))).sort((a, b) => b - a) as number[];
          setQualities(heights.length ? [{ label: "Auto", height: "auto" }, ...heights.map((h) => ({ label: `${h}p`, height: h }))] : []);
          // Audio menu (dedupe by language/name so a channel isn't listed twice for bitrate variants).
          const seen = new Set<string>();
          const alist: string[] = [];
          for (const t of hls.audioTracks ?? []) {
            const l = t.lang || t.name;
            if (l && !seen.has(l)) { seen.add(l); alist.push(l); }
          }
          setAudioLangs(alist);
          const cur = (hls.audioTracks ?? [])[hls.audioTrack];
          setCurLang(cur ? cur.lang || cur.name : "");
          // Subtitle tracks from hls.js
          const subs = (hls.subtitleTracks ?? []).map((t, idx) => ({
            id: idx,
            label: t.name || (t.lang ? langName(t.lang) : `Track ${idx + 1}`),
          }));
          setSubtitles(subs);
          setCurSubtitle(typeof hls.subtitleTrack === "number" ? hls.subtitleTrack : -1);
        };
        hls.on(Hls.Events.ERROR, (_e, data) => {
          console.error("[hls.js]", data.type, data.details, data.reason ?? "", data.error ?? "", data);
          const xhr = (data as any)?.networkDetails as XMLHttpRequest | undefined;
          if (xhr?.status === 403 && xhr.getResponseHeader?.("x-geo-blocked") === "1") {
            sawGeoBlock = true;
          }
          if (data.fatal) {
            failOrFallback(
              isCatchup
                ? "Catch-up isn’t available for this show — Jio didn’t return a playable recording. Most other shows work."
                : hlsMessage(data)
            );
          }
        });
        hls.on(Hls.Events.MANIFEST_PARSED, () => {
          if (token !== playTokenRef.current) return;
          setLoading(false);
          syncTracks();
          const heights = Array.from(new Set((hls.levels ?? []).map((l) => l.height).filter(Boolean))) as number[];
          const target = prefTargetHeight(heights, readPrefQuality());
          if (target != null) {
            const i = hls.levels.findIndex((l) => l.height === target);
            if (i >= 0) { hls.currentLevel = i; setCurQuality(target); }
          }
          attemptAutoPlay(video, token);
        });
        hls.on(Hls.Events.AUDIO_TRACKS_UPDATED, syncTracks);
        hls.on(Hls.Events.AUDIO_TRACK_SWITCHED, syncTracks);
        hls.on(Hls.Events.SUBTITLE_TRACKS_UPDATED, syncTracks);
        hls.on(Hls.Events.SUBTITLE_TRACK_SWITCH, syncTracks);
        hls.loadSource(directMode ? src.manifestUrl : proxied(src.manifestUrl));
        hls.attachMedia(video);
        return;
      }
      // Fallback for browsers with native HLS but no MSE (older Safari / iOS).
      if (video.canPlayType("application/vnd.apple.mpegurl")) {
        engineRef.current = { kind: "native", inst: null };
        video.src = proxied(src.manifestUrl);
        video.addEventListener("loadedmetadata", () => {
          if (token !== playTokenRef.current) return;
          setLoading(false);
          attemptAutoPlay(video, token);
        }, { once: true });
        video.addEventListener("error", () => failOrFallback("Playback error — couldn’t load this stream."), { once: true });
        return;
      }
      failOrFallback("This browser can’t play HLS.");
      return;
    }

    // DRM DASH → Shaka (Widevine needs a secure context, i.e. the server's https:// URL).
    shaka.polyfill.installAll();
    if (!shaka.Player.isBrowserSupported()) {
      failOrFallback("This browser can’t play the stream (no MSE/EME).");
      return;
    }
    try {
      const player: any = new shaka.Player();
      engineRef.current = { kind: "shaka", inst: player };
      await player.attach(video);
      if (token !== playTokenRef.current) {
        try { player.destroy(); } catch {}
        return;
      }
      if (src.licenseKey) {
        const clearKeys = parseClearKeys(src.licenseKey);
        if (Object.keys(clearKeys).length > 0) player.configure({ drm: { clearKeys } });
      } else if (src.licenseServerUrl) {
        const licUrl = apiUrl(src.licenseServerUrl);
        player.configure({
          drm: {
            servers: {
              "com.widevine.alpha": licUrl,
              "com.microsoft.playready": licUrl,
            },
          },
        });
      } else if (src.hasDrm) {
        player.configure({ drm: { servers: { "com.widevine.alpha": apiUrl(`/api/play/${encodeURIComponent(activeCid)}/license`) } } });
      }
      const proxyPrefix = apiUrl("/api/proxy");
      if (!directMode) {
        player.getNetworkingEngine().registerRequestFilter((type: any, request: any) => {
          if (type === shaka.net.NetworkingEngine.RequestType.LICENSE) return;
          request.uris = request.uris.map((u: string) => {
            const alreadyProxied = u.startsWith("/api/proxy") || u.startsWith(proxyPrefix);
            return alreadyProxied || !/^https?:\/\//i.test(u) ? u : proxied(u);
          });
        });
        player.getNetworkingEngine().registerResponseFilter((_type: any, response: any) => {
          const geoHeader = response?.headers?.["x-geo-blocked"] ?? response?.headers?.["X-Geo-Blocked"];
          if (response?.status === 403 && geoHeader === "1") {
            sawGeoBlock = true;
          }
        });
      }
      player.addEventListener("error", (e: any) => {
        if (e?.detail?.severity !== shaka.util.Error.Severity.CRITICAL) return;
        const shakaStatus = e?.detail?.data?.[1];
        if (shakaStatus === 403 && /block access from your country/i.test(String(e?.detail?.data?.[4] ?? ""))) {
          sawGeoBlock = true;
        }
        failOrFallback(drmMessage(e?.detail), { preferHdDrop: true });
      });
      if (lowLatencyRef.current) {
        player.configure({ streaming: { lowLatencyMode: true } });
      }
      await player.load(src.manifestUrl);
      if (token !== playTokenRef.current) return;
      setLoading(false);
      attemptAutoPlay(video, token);
      try {
        setAudioLangs(player.getAudioLanguages());
        setCurLang(player.getVariantTracks().find((t: any) => t.active)?.language ?? "");
        const textTracks: any[] = player.getTextTracks?.() ?? [];
        setSubtitles(textTracks.map((t: any) => ({
          id: Number(t.id),
          label: t.label || (t.language ? langName(t.language) : `Track ${t.id}`),
        })));
        const activeText = textTracks.find((t: any) => t.active);
        setCurSubtitle(activeText && player.isTextTrackVisible?.() ? Number(activeText.id) : -1);
        const heights = Array.from(new Set(player.getVariantTracks().map((t: any) => t.height).filter(Boolean))).sort((a: any, b: any) => b - a) as number[];
        setQualities([{ label: "Auto", height: "auto" }, ...heights.map((h) => ({ label: `${h}p`, height: h }))]);
        const target = prefTargetHeight(heights, readPrefQuality());
        if (target != null) {
          player.configure({ abr: { enabled: false } });
          const t = player.getVariantTracks().find((v: any) => v.height === target);
          if (t) { player.selectVariantTrack(t, true); setCurQuality(target); }
        }
      } catch {}
    } catch (e: any) {
      failOrFallback(drmMessage(e) || e?.message || "Failed to start playback", { preferHdDrop: true });
    }
  }, [cid, isCatchup, teardownEngine, attemptAutoPlay]);

  useEffect(() => {
    let cancelled = false;
    playTokenRef.current += 1;
    teardownEngine();
    backupSourcesRef.current = [];
    setCurrentBackupSources([]);
    setCurrentBackupIndex(0);
    setError(null);
    setNotEntitled(false);
    setLoading(true);
    setAudioLangs([]);
    setCurLang("");
    setSubtitles([]);
    setCurSubtitle(-1);
    setQualities([]);
    setCurQuality("auto");
    setDuration(0);
    setPosition(0);
    setBehind(0);
    edgeGap.current = Infinity;

    async function start() {
      if (!videoRef.current) return;
      let key = cid;
      if (/^\d+$/.test(cid) && hdFailed !== cid && (await widevineOk())) key = `hd.${cid}`;
      if (cancelled) return;
      const hdTry = key !== cid;
      let info;
      try {
        info = await api.playInfo(key);
      } catch (e: any) {
        if (hdTry) {
          if (!cancelled) setHdFailed(cid);
          return;
        }
        if (!cancelled) {
          setError(e?.message ?? "Failed to start playback");
          setLoading(false);
        }
        return;
      }
      if (cancelled) return;

      const sources: PlaybackSource[] = info.sources?.length
        ? info.sources
        : [{
            name: info.channelId.startsWith("m3u.") ? "M3U Playlist" : "JioTV",
            channelId: info.channelId || key,
            isMpd: info.isMpd,
            manifestUrl: info.manifestUrl,
            hasDrm: info.hasDrm,
            licenseKey: info.licenseKey,
            licenseServerUrl: info.licenseServerUrl,
            entitled: info.entitled,
          }];

      backupSourcesRef.current = sources;
      setCurrentBackupSources(sources);
      setCurrentBackupIndex(0);
      await loadSource(0, { sourcesList: sources, allowAutoFallback: true, allowHdDrop: hdTry && sources[0]?.name === "JioTV" });
    }

    start();
    return () => {
      cancelled = true;
      playTokenRef.current += 1;
      teardownEngine();
    };
  }, [cid, hdFailed, loadSource, teardownEngine]);

  useEffect(() => {
    const v = videoRef.current; if (!v) return;
    const onPlay = () => setPaused(false), onPause = () => setPaused(true);
    const onVol = () => {
      setMuted(v.muted);
      setVolume(v.volume);
      if (!v.muted) setAutoMuted(false);
    };
    // Only expose a finite duration for VOD (catch-up); live streams report Infinity.
    const onDur = () => setDuration(Number.isFinite(v.duration) ? v.duration : 0);
    const onTime = () => {
      setPosition(v.currentTime);
      const s = v.seekable;
      // hls.js reports a finite, growing duration for live, so don't key on duration here.
      const b = s.length ? Math.max(0, s.end(s.length - 1) - v.currentTime) : 0;
      if (!v.paused && v.readyState >= 3) edgeGap.current = Math.min(edgeGap.current, b);
      setBehind(b);
    };
    v.addEventListener("play", onPlay); v.addEventListener("pause", onPause); v.addEventListener("volumechange", onVol);
    v.addEventListener("durationchange", onDur); v.addEventListener("timeupdate", onTime);
    return () => {
      v.removeEventListener("play", onPlay); v.removeEventListener("pause", onPause); v.removeEventListener("volumechange", onVol);
      v.removeEventListener("durationchange", onDur); v.removeEventListener("timeupdate", onTime);
    };
  }, []);

  const showFlash = useCallback((text: string) => {
    setHudFlash(text);
    window.clearTimeout(flashTimer.current);
    flashTimer.current = window.setTimeout(() => setHudFlash(null), 1400);
  }, []);

  const nudge = useCallback(() => {
    setControls(true);
    window.clearTimeout(hideTimer.current);
    if (menuRef.current) return;
    hideTimer.current = window.setTimeout(() => {
      if (!menuRef.current) setControls(false);
    }, 3200);
  }, []);
  useEffect(() => {
    if (menu) {
      setControls(true);
      window.clearTimeout(hideTimer.current);
    } else {
      nudge();
    }
  }, [menu, nudge]);
  useEffect(() => {
    if (!showStreamInfo) return;
    const sample = () => {
      const v = videoRef.current;
      const eng = engineRef.current;
      let bitrateKbps = 0;
      let engine = "Native";
      if (eng?.kind === "hls") {
        engine = "HLS";
        const lv = eng.inst.levels?.[eng.inst.currentLevel];
        if (lv?.bitrate) bitrateKbps = Math.round(lv.bitrate / 1000);
      } else if (eng?.kind === "shaka") {
        engine = "DASH";
        const active = eng.inst.getVariantTracks?.().find((t: any) => t.active);
        if (active?.bandwidth) bitrateKbps = Math.round(active.bandwidth / 1000);
      } else if (!eng) {
        engine = "—";
      }
      setStreamStats({
        engine,
        width: v?.videoWidth || 0,
        height: v?.videoHeight || 0,
        bitrateKbps,
      });
    };
    sample();
    const id = window.setInterval(sample, 1000);
    return () => window.clearInterval(id);
  }, [showStreamInfo, currentBackupIndex, loading]);
  useEffect(() => () => {
    window.clearTimeout(hideTimer.current);
    window.clearTimeout(flashTimer.current);
  }, []);

  useEffect(() => {
    const v = videoRef.current;
    const handleFullscreenChange = () => {
      const doc = document as Document & { webkitFullscreenElement?: Element | null };
      const fsEl = document.fullscreenElement ?? doc.webkitFullscreenElement ?? null;
      const active = Boolean(fsEl);
      setIsFullscreen(active);
      if (active) lockLandscapeOrientation();
      else unlockOrientation();
      nudge();
    };
    const handleVideoBeginFs = () => {
      setIsFullscreen(true);
      lockLandscapeOrientation();
      nudge();
    };
    const handleVideoEndFs = () => {
      setIsFullscreen(false);
      unlockOrientation();
      nudge();
    };
    document.addEventListener("fullscreenchange", handleFullscreenChange);
    document.addEventListener("webkitfullscreenchange", handleFullscreenChange);
    v?.addEventListener("webkitbeginfullscreen", handleVideoBeginFs);
    v?.addEventListener("webkitendfullscreen", handleVideoEndFs);
    return () => {
      document.removeEventListener("fullscreenchange", handleFullscreenChange);
      document.removeEventListener("webkitfullscreenchange", handleFullscreenChange);
      v?.removeEventListener("webkitbeginfullscreen", handleVideoBeginFs);
      v?.removeEventListener("webkitendfullscreen", handleVideoEndFs);
      unlockOrientation();
    };
  }, [nudge]);

  const pickZoom = (mode: ZoomMode) => {
    setZoomMode(mode);
    try { localStorage.setItem("zoomMode", mode); } catch {}
    showFlash(`View: ${mode}`);
    nudge();
  };
  const cycleZoom = () => {
    const next = zoomModes[(zoomModes.indexOf(zoomMode) + 1) % zoomModes.length];
    pickZoom(next);
  };

  const togglePlay = () => {
    const v = videoRef.current;
    if (!v) return;
    if (v.paused) {
      setPaused(false);
      v.play().catch(() => setPaused(true));
    } else {
      v.pause();
      setPaused(true);
    }
    nudge();
  };
  const onVolInput = (val: number) => { const v = videoRef.current; if (!v) return; v.volume = val; v.muted = val === 0; };
  const toggleMute = () => { const v = videoRef.current; if (v) v.muted = !v.muted; nudge(); };
  const togglePiP = () => { const v = videoRef.current; if (!v) return; document.pictureInPictureElement ? document.exitPictureInPicture() : v.requestPictureInPicture?.().catch(() => {}); };
  // ←/→: 10 s inside what the stream keeps (the whole show for catch-up, ~60 s for live).
  const seekBy = (d: number) => {
    const v = videoRef.current; if (!v || !v.seekable.length) return;
    // Live: never past the player's own gap behind the edge, or it stalls waiting for segments.
    const end = v.seekable.end(v.seekable.length - 1) - (isCatchup ? 0 : liveGap());
    v.currentTime = Math.min(end, Math.max(v.seekable.start(0), v.currentTime + d)); nudge();
  };
  const liveGap = () => (Number.isFinite(edgeGap.current) ? edgeGap.current : 3);
  const goLiveEdge = () => { const v = videoRef.current; if (v?.seekable.length) { v.currentTime = v.seekable.end(v.seekable.length - 1) - liveGap(); v.play().catch(() => {}); } };
  const unifiedFullscreen = () => {
    const el = boxRef.current as (HTMLDivElement & { webkitRequestFullscreen?: () => Promise<void> | void }) | null;
    const v = videoRef.current as (HTMLVideoElement & { webkitEnterFullscreen?: () => void }) | null;
    const doc = document as Document & {
      webkitFullscreenElement?: Element | null;
      webkitExitFullscreen?: () => Promise<void> | void;
    };
    const fsEl = document.fullscreenElement ?? doc.webkitFullscreenElement ?? null;
    if (fsEl) {
      unlockOrientation();
      if (document.exitFullscreen) document.exitFullscreen().catch(() => {});
      else doc.webkitExitFullscreen?.();
      return;
    }
    if (el?.requestFullscreen) {
      el.requestFullscreen()
        .then(() => lockLandscapeOrientation())
        .catch(() => {});
    } else if (el?.webkitRequestFullscreen) {
      el.webkitRequestFullscreen();
      lockLandscapeOrientation();
    } else if (v?.webkitEnterFullscreen) {
      v.webkitEnterFullscreen();
      lockLandscapeOrientation();
    }
  };
  const keyActionsRef = useRef<Record<string, () => void>>({});
  keyActionsRef.current = {
    " ": togglePlay,
    k: togglePlay,
    f: unifiedFullscreen,
    m: toggleMute,
    p: togglePiP,
    z: cycleZoom,
    escape: () => setMenu(false),
    arrowleft: () => seekBy(-10),
    arrowright: () => seekBy(10),
  };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      // Space on a focused button presses that button instead.
      if (typing(e) || (e.key === " " && (e.target as HTMLElement)?.tagName === "BUTTON")) return;
      const fn = keyActionsRef.current[e.key.toLowerCase()];
      if (fn) { e.preventDefault(); fn(); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  const pickLang = (l: string) => {
    const eng = engineRef.current; if (!eng) return;
    if (eng.kind === "shaka") eng.inst.selectAudioLanguage(l);
    else if (eng.kind === "hls") { const i = (eng.inst.audioTracks ?? []).findIndex((t: any) => (t.lang || t.name) === l); if (i >= 0) eng.inst.audioTrack = i; }
    setCurLang(l);
  };
  const pickSubtitle = (id: number) => {
    const eng = engineRef.current; if (!eng) return;
    if (eng.kind === "hls") {
      eng.inst.subtitleTrack = id;
    } else if (eng.kind === "shaka") {
      if (id < 0) {
        eng.inst.setTextTrackVisibility?.(false);
      } else {
        const track = (eng.inst.getTextTracks?.() ?? []).find((t: any) => Number(t.id) === id);
        if (track) {
          eng.inst.selectTextTrack?.(track);
          eng.inst.setTextTrackVisibility?.(true);
        }
      }
    }
    setCurSubtitle(id);
  };
  const pickQuality = (q: QualityOpt) => {
    const eng = engineRef.current; if (!eng) return;
    if (q.height === "auto") {
      if (eng.kind === "shaka") eng.inst.configure({ abr: { enabled: true } });
      else if (eng.kind === "hls") eng.inst.currentLevel = -1;
      setCurQuality("auto");
      showFlash("Quality: Auto");
      return;
    }
    const targetH = q.height;
    if (eng.kind === "shaka") {
      const tracks = (eng.inst.getVariantTracks?.() ?? []).filter((v: any) => v.height);
      const exact = tracks.find((v: any) => v.height === targetH);
      const fallback = tracks
        .slice()
        .sort((a: any, b: any) => Math.abs(a.height - targetH) - Math.abs(b.height - targetH))[0];
      const chosen = exact ?? fallback;
      if (chosen) {
        eng.inst.configure({ abr: { enabled: false } });
        eng.inst.selectVariantTrack(chosen, true);
      }
    } else if (eng.kind === "hls") {
      const levels = eng.inst.levels ?? [];
      let idx = levels.findIndex((l: any) => l.height === targetH);
      if (idx < 0 && levels.length) {
        let bestDiff = Infinity;
        levels.forEach((l: any, i: number) => {
          if (!l.height) return;
          const diff = Math.abs(l.height - targetH);
          if (diff < bestDiff) { bestDiff = diff; idx = i; }
        });
      }
      if (idx >= 0) eng.inst.currentLevel = idx;
    }
    setCurQuality(targetH);
    showFlash(`Quality: ${q.label}`);
  };
  const toggleLowLatency = () => {
    const next = !lowLatency;
    setLowLatency(next);
    lowLatencyRef.current = next;
    try { localStorage.setItem("lowLatencyMode", next ? "1" : "0"); } catch {}
    showFlash(`Low latency: ${next ? "On" : "Off"}`);
    const eng = engineRef.current;
    if (eng?.kind === "shaka") {
      eng.inst.configure({ streaming: { lowLatencyMode: next } });
    } else if (eng?.kind === "hls" && backupSourcesRef.current[currentBackupIndex]) {
      void loadSource(currentBackupIndex, { allowAutoFallback: false, allowHdDrop: false });
    }
  };
  const toggleStreamInfo = () => {
    const next = !showStreamInfo;
    setShowStreamInfo(next);
    try { localStorage.setItem("showStreamInfo", next ? "1" : "0"); } catch {}
  };

  const unmuteAutoPlay = () => {
    const v = videoRef.current;
    if (!v) return;
    v.muted = false;
    if (v.volume === 0) v.volume = 1;
    setMuted(false);
    setAutoMuted(false);
    if (v.paused) v.play().catch(() => {});
    nudge();
  };

  const handleVideoPointerDown = () => {
    controlsAtDownRef.current = controls;
  };

  const handleVideoClick = () => {
    if (menu) {
      setMenu(false);
      return;
    }
    if (autoMuted) {
      unmuteAutoPlay();
      return;
    }
    // Tapping or clicking the video screen only toggles controls visibility; never pause playback.
    if (controlsAtDownRef.current) {
      window.clearTimeout(hideTimer.current);
      setControls(false);
    } else {
      nudge();
    }
  };

  const activeSource = currentBackupSources[currentBackupIndex];
  const altSourceIndex = currentBackupSources.findIndex((_, i) => i !== currentBackupIndex);

  const settingsContent = (
    <div className="space-y-3">
      {/* Quality */}
      <div>
        <div className="text-[11px] font-semibold uppercase tracking-wider text-white/60 mb-1.5">Quality</div>
        <div className="grid grid-cols-4 gap-1">
          {FIXED_QUALITY_PRESETS.map((q) => {
            const active = curQuality === q.height;
            return (
              <button
                key={q.label}
                type="button"
                onClick={() => pickQuality(q)}
                className={`px-1.5 py-1.5 rounded text-xs font-medium transition-colors ${active ? "bg-accent text-accent-fg" : "bg-white/10 text-white/90 hover:bg-white/20"}`}
              >
                {q.label}
              </button>
            );
          })}
        </div>
        {qualities.length > 1 && (
          <div className="text-[10px] text-white/50 mt-1">
            Stream ladders: {qualities.filter((q) => q.height !== "auto").map((q) => q.label).join(", ")}
          </div>
        )}
      </div>

      {/* View */}
      <div className="border-t border-white/10 pt-2.5">
        <div className="text-[11px] font-semibold uppercase tracking-wider text-white/60 mb-1.5">View</div>
        <div className="grid grid-cols-3 gap-1">
          {viewModes.map((mode) => {
            const active = zoomMode === mode;
            return (
              <button
                key={mode}
                type="button"
                onClick={() => pickZoom(mode)}
                className={`px-2 py-1.5 rounded text-xs font-medium capitalize transition-colors ${active ? "bg-accent text-accent-fg" : "bg-white/10 text-white/90 hover:bg-white/20"}`}
              >
                {mode}
              </button>
            );
          })}
        </div>
      </div>

      {/* Source */}
      <div className="border-t border-white/10 pt-2.5">
        <div className="text-[11px] font-semibold uppercase tracking-wider text-white/60 mb-1.5">Source</div>
        {currentBackupSources.length > 0 ? (
          <div className="flex flex-col gap-1">
            {currentBackupSources.map((source, i) => {
              const active = i === currentBackupIndex;
              const roleLabel = i === 0 ? "Primary" : `Backup ${i}`;
              return (
                <button
                  key={`${source.channelId}-${i}`}
                  type="button"
                  onClick={() => {
                    showFlash(`Source: ${source.name}`);
                    void loadSource(i, { allowAutoFallback: false, allowHdDrop: false });
                  }}
                  className={`flex items-center justify-between gap-2 w-full px-2.5 py-1.5 rounded text-xs transition-colors ${active ? "bg-accent text-accent-fg font-semibold" : "bg-white/10 text-white/90 hover:bg-white/20"}`}
                >
                  <span className="truncate">{source.name}</span>
                  <span className={`text-[10px] shrink-0 ${active ? "opacity-85" : "text-white/55"}`}>{roleLabel}</span>
                </button>
              );
            })}
          </div>
        ) : (
          <div className="text-xs text-white/55">Loading stream source…</div>
        )}
      </div>

      {/* Audio & Subtitles */}
      <div className="border-t border-white/10 pt-2.5 space-y-2">
        <div>
          <div className="text-[11px] font-semibold uppercase tracking-wider text-white/60 mb-1.5">Audio</div>
          {audioLangs.length > 0 ? (
            <div className="flex flex-wrap gap-1">
              {audioLangs.map((l) => {
                const active = curLang === l;
                return (
                  <button
                    key={l}
                    type="button"
                    onClick={() => pickLang(l)}
                    className={`px-2 py-1 rounded text-xs transition-colors ${active ? "bg-accent text-accent-fg font-medium" : "bg-white/10 text-white/90 hover:bg-white/20"}`}
                  >
                    {langName(l)}
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="text-xs text-white/55">Default</div>
          )}
        </div>
        <div>
          <div className="text-[11px] font-semibold uppercase tracking-wider text-white/60 mb-1.5">Subtitles</div>
          <div className="flex flex-wrap gap-1">
            <button
              type="button"
              onClick={() => pickSubtitle(-1)}
              className={`px-2 py-1 rounded text-xs transition-colors ${curSubtitle < 0 ? "bg-accent text-accent-fg font-medium" : "bg-white/10 text-white/90 hover:bg-white/20"}`}
            >
              Off
            </button>
            {subtitles.map((s) => {
              const active = curSubtitle === s.id;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => pickSubtitle(s.id)}
                  className={`px-2 py-1 rounded text-xs transition-colors ${active ? "bg-accent text-accent-fg font-medium" : "bg-white/10 text-white/90 hover:bg-white/20"}`}
                >
                  {s.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Toggles */}
      <div className="border-t border-white/10 pt-2.5 space-y-1.5">
        <button
          type="button"
          role="switch"
          aria-checked={lowLatency}
          onClick={toggleLowLatency}
          className="flex items-center justify-between w-full px-2 py-1.5 rounded bg-white/5 hover:bg-white/10 text-xs transition-colors"
        >
          <span>Low latency mode</span>
          <span className={`w-8 h-4 rounded-full p-0.5 flex items-center transition-colors ${lowLatency ? "bg-accent justify-end" : "bg-white/25 justify-start"}`}>
            <span className="w-3 h-3 rounded-full bg-white shadow" />
          </span>
        </button>
        <button
          type="button"
          role="switch"
          aria-checked={showStreamInfo}
          onClick={toggleStreamInfo}
          className="flex items-center justify-between w-full px-2 py-1.5 rounded bg-white/5 hover:bg-white/10 text-xs transition-colors"
        >
          <span>Stream info</span>
          <span className={`w-8 h-4 rounded-full p-0.5 flex items-center transition-colors ${showStreamInfo ? "bg-accent justify-end" : "bg-white/25 justify-start"}`}>
            <span className="w-3 h-3 rounded-full bg-white shadow" />
          </span>
        </button>
      </div>
    </div>
  );

  return (
    <div
      ref={boxRef}
      data-zoom={zoomMode}
      className={`player-box relative bg-black overflow-hidden border border-border/60 shadow-lg ${isFullscreen ? "w-full h-full rounded-none border-0" : "w-full aspect-video rounded-xl"}`}
      onMouseMove={(e) => { if (e.movementX !== 0 || e.movementY !== 0) nudge(); }}
      onMouseLeave={() => { if (!menuRef.current) setControls(false); }}
      style={{ cursor: controls ? "default" : "none" }}
    >
      <video
        ref={videoRef}
        className={`absolute inset-0 h-full w-full ${ZOOM_CLASS[zoomMode]}`}
        autoPlay
        playsInline
        onPointerDown={handleVideoPointerDown}
        onClick={handleVideoClick}
      />

      {/* Top HUD bar: channel logo, name, Ch number & active source */}
      <div
        onTouchStart={nudge}
        className={`player-hud-top absolute inset-x-0 top-0 px-3 py-2.5 sm:px-4 sm:py-3 bg-gradient-to-b from-black/85 via-black/45 to-transparent flex items-center justify-between gap-3 transition-opacity ${controls ? "opacity-100" : "opacity-0 pointer-events-none"}`}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          {logoUrl && <ChannelLogo src={logoUrl} name={title} surface="hud" className="h-8 w-12 sm:h-9 sm:w-16" />}
          <div className="min-w-0">
            <div className="text-white text-sm sm:text-base font-semibold truncate leading-tight">{title}</div>
            <div className="flex items-center gap-2 text-[11px] text-white/75 tabular-nums">
              {channelNumber ? <span>Ch {channelNumber}</span> : null}
              {activeSource && <span>{channelNumber ? "· " : ""}{activeSource.name}</span>}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <span className="hidden sm:inline-block px-2 py-0.5 rounded bg-white/15 border border-white/15 text-[11px] font-medium text-white/90 capitalize">
            {zoomMode}
          </span>
        </div>
      </div>

      {autoMuted && !loading && !error && !badge && (
        <button
          type="button"
          onClick={unmuteAutoPlay}
          className="absolute top-3 right-3 z-10 px-3 py-1.5 rounded-md bg-black/80 border border-white/25 text-white text-xs font-medium hover:bg-black transition-colors"
        >
          Muted · Tap to unmute
        </button>
      )}

      {showStreamInfo && (
        <div className="pointer-events-none absolute top-14 left-3 z-10 px-2.5 py-2 rounded-md bg-black/80 border border-white/20 text-[11px] leading-snug text-white/90 font-mono tabular-nums space-y-0.5">
          <div>Source: {activeSource?.name ?? "—"} ({streamStats.engine})</div>
          <div>Video: {streamStats.width && streamStats.height ? `${streamStats.width}×${streamStats.height}` : "—"}{streamStats.bitrateKbps ? ` · ${(streamStats.bitrateKbps / 1000).toFixed(2)} Mbps` : ""}</div>
          <div>View: {zoomMode} · Latency: {isCatchup ? "VOD" : `${Math.round(lag)}s`}{lowLatency ? " (LL)" : ""}</div>
        </div>
      )}

      {badge && <div className="absolute top-3 right-3 px-3 py-1 rounded-md bg-black/80 border border-white/20 text-white text-2xl font-semibold tabular-nums">{badge}<span className="animate-pulse">_</span></div>}

      {hudFlash && (
        <div className="pointer-events-none absolute top-14 left-1/2 -translate-x-1/2 px-3 py-1 rounded bg-black/80 border border-white/20 text-white text-xs font-medium capitalize shadow-md">
          {hudFlash}
        </div>
      )}

      {/* center state */}
      <div className="absolute inset-0 grid place-items-center pointer-events-none">
        {loading && !error && <div className="h-10 w-10 rounded-full border-2 border-white/25 border-t-white animate-spin" />}
        {!loading && !error && paused && controls && (
          <button
            type="button"
            onClick={togglePlay}
            aria-label="Resume playback"
            className="pointer-events-auto h-14 w-14 sm:h-16 sm:w-16 rounded-full bg-black/65 border border-white/25 text-white grid place-items-center hover:bg-black/80 transition-transform hover:scale-105"
          >
            <svg width="26" height="26" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z" /></svg>
          </button>
        )}
        {error && (
          <div className="card bg-surface max-w-sm mx-3 text-center pointer-events-auto">
            <div className={`font-semibold text-sm ${notEntitled ? "text-warning" : "text-error"}`}>{error}</div>
            {(() => {
              if (notEntitled)
                return <p className="text-muted text-xs mt-2">Jio returned a paywall fallback for this channel — your account doesn’t have the pack that includes it. Free/subscribed channels play fine.</p>;
              if (/unavailable|blocked|not in your|isn’t (in|available)|catch-up|secure connection|https:\/\/|404|plan/i.test(error ?? ""))
                return null;
              if (location.protocol !== "https:" && location.hostname !== "localhost")
                return <p className="text-muted text-xs mt-2">For DRM channels, open the server’s https:// URL (Account → HTTPS).</p>;
              return <p className="text-muted text-xs mt-2">Couldn’t play this stream. If it’s a DRM channel, open the server’s https:// URL; otherwise the channel may be temporarily down on Jio’s side.</p>;
            })()}
            <div className="flex flex-wrap items-center justify-center gap-2 mt-3">
              <button
                type="button"
                className="btn-secondary btn-sm"
                onClick={() => void loadSource(currentBackupIndex, { allowAutoFallback: false, allowHdDrop: false })}
              >
                Retry
              </button>
              {altSourceIndex >= 0 && (
                <button
                  type="button"
                  className="btn-primary btn-sm"
                  onClick={() => {
                    const alt = currentBackupSources[altSourceIndex];
                    if (alt) showFlash(`Source: ${alt.name}`);
                    void loadSource(altSourceIndex, { allowAutoFallback: false, allowHdDrop: false });
                  }}
                >
                  Switch to {currentBackupSources[altSourceIndex].name}
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      {/* controls: LIVE, prev, play/pause, next on the left; settings gear & fullscreen on the right */}
      <div
        onTouchStart={nudge}
        className={`player-hud-bottom absolute inset-x-0 bottom-0 flex flex-col gap-2 px-2.5 py-2.5 sm:px-4 sm:py-3 bg-gradient-to-t from-black/95 via-black/65 to-transparent transition-opacity ${controls ? "opacity-100" : "opacity-0 pointer-events-none"}`}
      >
        {/* Seek bar — catch-up only (live HLS reports a short DVR window we must NOT expose as a scrubber). */}
        {isCatchup && duration > 0 && (
          <div className="flex items-center gap-2 text-white text-[11px] tabular-nums">
            <span>{fmtDur(position)}</span>
            <input type="range" min={0} max={Math.max(1, duration)} step={1} value={Math.min(position, duration)}
              onChange={(e) => { const v = videoRef.current; const t = Number(e.target.value); if (v) { v.currentTime = t; setPosition(t); } }}
              className="flex-1 accent-white" title="Seek" />
            <span>{fmtDur(duration)}</span>
          </div>
        )}
        <div className="flex items-center justify-between gap-2">
          {/* Left: LIVE, previous, play/pause, next (+ mute/volume) */}
          <div className="flex items-center gap-0.5 sm:gap-1 min-w-0">
            {!isCatchup && (
              <button
                type="button"
                onClick={goLiveEdge}
                title="Back to live"
                disabled={atLive || loading || Boolean(error)}
                className={`mr-1 px-2 h-7 rounded-md text-[11px] font-semibold tracking-wide whitespace-nowrap transition-colors ${atLive ? "text-white bg-white/10 cursor-default" : "bg-white/20 text-white hover:bg-white/30"}`}
              >
                <span className={`inline-block w-1.5 h-1.5 rounded-full mr-1 align-middle ${atLive ? "bg-error" : "bg-white/60"}`} />
                {atLive || loading || error ? "LIVE" : `−${Math.round(lag)}s`}
              </button>
            )}
            <button
              type="button"
              disabled={!prevChannel}
              className="text-white w-9 h-9 md:w-8 md:h-8 grid place-items-center rounded-md hover:bg-white/15 disabled:opacity-40 disabled:cursor-not-allowed"
              onClick={prevChannel}
              title="Previous channel (↑)"
              aria-label="Previous channel"
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M6 6h2v12H6zm3.5 6 8.5 6V6z" /></svg>
            </button>
            <button
              type="button"
              className="text-white w-9 h-9 md:w-9 md:h-9 grid place-items-center rounded-md bg-white/15 hover:bg-white/25"
              onClick={togglePlay}
              title={paused ? "Play" : "Pause"}
              aria-label={paused ? "Play" : "Pause"}
              aria-pressed={paused}
            >
              {paused ? (
                <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z" /></svg>
              ) : (
                <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M6 5h4v14H6zM14 5h4v14h-4z" /></svg>
              )}
            </button>
            <button
              type="button"
              disabled={!nextChannel}
              className="text-white w-9 h-9 md:w-8 md:h-8 grid place-items-center rounded-md hover:bg-white/15 disabled:opacity-40 disabled:cursor-not-allowed"
              onClick={nextChannel}
              title="Next channel (↓)"
              aria-label="Next channel"
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M6 18l8.5-6L6 6v12zM16 6v12h2V6h-2z" /></svg>
            </button>
            <button
              type="button"
              className="text-white w-9 h-9 md:w-8 md:h-8 grid place-items-center rounded-md hover:bg-white/15 ml-0.5"
              onClick={toggleMute}
              title="Mute (M)"
              aria-label="Mute"
            >
              {muted || volume === 0 ? (
                <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M3 9v6h4l5 5V4L7 9H3zm13.5 3L19 9.5 17.5 8 15 10.5 12.5 8 11 9.5 13.5 12 11 14.5 12.5 16 15 13.5 17.5 16 19 14.5z" /></svg>
              ) : (
                <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M3 9v6h4l5 5V4L7 9H3zm13 3a4 4 0 0 0-2-3.5v7A4 4 0 0 0 16 12z" /></svg>
              )}
            </button>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={muted ? 0 : volume}
              onChange={(e) => onVolInput(Number(e.target.value))}
              className="hidden md:block w-16 lg:w-20 accent-white"
              title="Volume"
              aria-label="Volume"
            />
          </div>

          {/* Right: Settings gear icon & Fullscreen (plus PiP on larger screens) */}
          <div className="flex items-center gap-0.5 sm:gap-1 shrink-0">
            {document.pictureInPictureEnabled && (
              <button
                type="button"
                className="hidden sm:grid text-white w-9 h-9 md:w-8 md:h-8 place-items-center rounded-md hover:bg-white/15"
                onClick={togglePiP}
                title="Picture-in-picture (P)"
                aria-label="Picture in picture"
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="2" y="4" width="20" height="16" rx="2" /><rect x="12" y="11" width="8" height="6" rx="1" fill="currentColor" /></svg>
              </button>
            )}
            <div className="relative">
              <button
                type="button"
                className={`text-white w-9 h-9 md:w-8 md:h-8 grid place-items-center rounded-md transition-colors ${menu ? "bg-white/25" : "hover:bg-white/15"}`}
                onClick={() => setMenu((m) => !m)}
                title="Settings (Quality, view, source, audio & toggles)"
                aria-label="Settings"
                aria-expanded={menu}
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.9.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.9 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.9l-.1-.1A2 2 0 1 1 6.9 4l.1.1a1.7 1.7 0 0 0 1.9.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.9-.3l.1-.1A2 2 0 1 1 20.9 6l-.1.1a1.7 1.7 0 0 0-.3 1.9V8a1.7 1.7 0 0 0 1.5 1H22a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" /></svg>
              </button>
              {menu && isFullscreen && (
                <>
                  <div className="fixed inset-0 z-10" onClick={() => setMenu(false)} />
                  <div
                    role="dialog"
                    aria-label="Player settings"
                    className="absolute bottom-11 right-0 z-20 w-72 max-w-[calc(100vw-2rem)] max-h-[min(calc(100dvh-4.5rem),420px)] overflow-y-auto rounded-lg border border-white/15 bg-black/90 backdrop-blur-md text-white shadow-xl p-3"
                  >
                    {settingsContent}
                  </div>
                </>
              )}
              {menu && !isFullscreen && createPortal(
                <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-3 sm:p-4">
                  <div className="fixed inset-0 bg-black/60 backdrop-blur-[1px]" onClick={() => setMenu(false)} />
                  <div
                    role="dialog"
                    aria-label="Player settings"
                    className="relative z-10 w-full max-w-sm sm:w-80 max-h-[82dvh] overflow-y-auto rounded-xl border border-white/15 bg-[#0f1117]/95 backdrop-blur-md text-white shadow-2xl p-3.5"
                  >
                    <div className="flex items-center justify-between gap-2 pb-2.5 mb-2.5 border-b border-white/10">
                      <span className="text-sm font-semibold">Player settings</span>
                      <button
                        type="button"
                        onClick={() => setMenu(false)}
                        aria-label="Close settings"
                        className="w-7 h-7 rounded-md grid place-items-center text-white/75 hover:text-white hover:bg-white/15 transition-colors"
                      >
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M18 6 6 18M6 6l12 12" /></svg>
                      </button>
                    </div>
                    {settingsContent}
                  </div>
                </div>,
                document.body
              )}
            </div>
            <button
              id="fullscreenBtn"
              type="button"
              className="text-white w-9 h-9 md:w-8 md:h-8 grid place-items-center rounded-md hover:bg-white/15"
              onClick={unifiedFullscreen}
              title={isFullscreen ? "Exit fullscreen (F)" : "Fullscreen (F)"}
              aria-label={isFullscreen ? "Exit fullscreen" : "Fullscreen"}
            >
              {isFullscreen ? (
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M4 14h6v6M20 10h-6V4M14 10l7-7M10 14l-7 7" /></svg>
              ) : (
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M8 3H5a2 2 0 0 0-2 2v3M16 3h3a2 2 0 0 1 2 2v3M8 21H5a2 2 0 0 1-2-2v-3M16 21h3a2 2 0 0 0 2-2v-3" /></svg>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

let widevine: Promise<boolean> | null = null;
/** Can this page decrypt Widevine? Needs a secure context (https or localhost); asked once per page load. */
function widevineOk(): Promise<boolean> {
  widevine ??= !window.isSecureContext || !navigator.requestMediaKeySystemAccess ? Promise.resolve(false)
    : navigator.requestMediaKeySystemAccess("com.widevine.alpha", [{ initDataTypes: ["cenc"], videoCapabilities: [{ contentType: 'video/mp4; codecs="avc1.42E01E"' }] }])
        .then(() => true, () => false);
  return widevine;
}

function fmtDur(s: number): string {
  const t = Math.max(0, Math.floor(s));
  const h = Math.floor(t / 3600), m = Math.floor((t % 3600) / 60), sec = t % 60;
  const mm = String(m).padStart(2, "0"), ss = String(sec).padStart(2, "0");
  return h > 0 ? `${h}:${mm}:${ss}` : `${m}:${ss}`;
}

function readPrefQuality(): string { try { return localStorage.getItem("prefQuality") || "auto"; } catch { return "auto"; } }
/** Maps a High/Medium/Low preference to a concrete height from the available ladder (null = Auto). */
function prefTargetHeight(heights: number[], pref: string): number | null {
  if (pref === "auto" || !heights.length) return null;
  const asc = [...heights].sort((a, b) => a - b);
  if (pref === "low") return asc[0];
  if (pref === "high") return asc[asc.length - 1];
  return asc[Math.floor((asc.length - 1) / 2)]; // mid
}

function drmMessage(detail: any): string {
  const code = detail?.code ?? detail?.detail?.code;
  // 1001 = BAD_HTTP_STATUS (the stream/CDN returned an error — usually not in your plan).
  if (code === 1001) return "Stream unavailable — the CDN returned an error (often the channel isn’t in your plan).";
  // 6001/6006/6007/6008/6012 = DRM key/license/CDM issues.
  if (code && [6001, 6006, 6007, 6008, 6012].includes(code)) return "DRM error — this channel likely needs hardware DRM (L1), which desktop browsers can’t decrypt. It plays on the TV app.";
  // 4042 = NO_WEB_CRYPTO_API — Shaka can't run over insecure HTTP. Point the user at the HTTPS URL.
  if (code === 4042) return "This DRM channel needs a secure connection — open the server’s https:// URL (Account → HTTPS).";
  return code ? `Playback error ${code}` : "";
}

function hlsMessage(data: any): string {
  // Non-DRM channels: a fatal network error almost always means the CDN rejected the token or the
  // channel isn't in the account's plan (a genuine media error is rare for these clear streams).
  if (data?.type === "networkError") return "Stream unavailable — the CDN returned an error (often the channel isn’t in your plan).";
  return "Playback error — couldn’t load this stream.";
}

function isDirectEligible(manifestUrl: string): boolean {
  try {
    const u = new URL(manifestUrl);
    const h = u.hostname.toLowerCase();
    const isJio = h === "jio.com" || h.endsWith(".jio.com") || h.endsWith(".jiocdn.com");
    return u.protocol === "https:" && !isJio && !manifestUrl.includes("__hdnea__");
  } catch {
    return false;
  }
}

function parseClearKeys(raw: string): Record<string, string> {
  const trimmed = raw.trim();
  if (!trimmed) return {};
  if (trimmed.startsWith("{")) {
    try {
      const parsed = JSON.parse(trimmed);
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        const out: Record<string, string> = {};
        for (const [kid, k] of Object.entries(parsed)) {
          if (typeof k === "string" && kid && k) out[kid.toLowerCase()] = k.toLowerCase();
        }
        return out;
      }
    } catch { /* fall through to colon-separated format */ }
  }
  const out: Record<string, string> = {};
  for (const pair of trimmed.split(",")) {
    const [kid, k] = pair.trim().split(":");
    if (kid && k) out[kid.trim().toLowerCase()] = k.trim().toLowerCase();
  }
  return out;
}

import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api, type Channel, type EpgProgram } from "./api";
import { useLangFilter, LanguageMenu, CategoryMenu } from "./lang";
import { IconSearch } from "./Icons";
import { loadChannels, cardLanguages, feedFor, type Card } from "./channels";
import { ChannelLogo, ProgramPreview } from "./ProgramVisuals";

const fmt = (ms: number) => new Date(ms).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

/** TV guide: per-channel Now / Next across a category. Click a row to watch. */
export function GuidePage() {
  const nav = useNavigate();
  const [channels, setChannels] = useState<Card[] | null>(null);
  const [group, setGroup] = useState("");
  const [favs, setFavs] = useState<Set<string>>(new Set());
  const [langs, toggleLang, clearLangs] = useLangFilter();
  const [page, setPage] = useState(0);
  const [q, setQ] = useState("");
  const [nowMs, setNowMs] = useState(() => Date.now());
  const FAV = "Favorites";
  const PAGE_SIZE = 15;

  useEffect(() => {
    loadChannels().then((r) => setChannels(r.cards)).catch(() => setChannels([]));
    api.favorites().then((r) => setFavs(new Set(r.ids))).catch(() => {});
  }, []);
  useEffect(() => {
    const t = window.setInterval(() => setNowMs(Date.now()), 30_000);
    return () => window.clearInterval(t);
  }, []);

  const groups = useMemo(() => [FAV, "All", ...Array.from(new Set((channels ?? []).map((c) => c.group))).sort()], [channels]);
  const languages = useMemo(() => Array.from(new Set((channels ?? []).flatMap(cardLanguages))).sort(), [channels]);
  useEffect(() => { if (!group) setGroup("All"); }, [group]);
  // Reset to the first page whenever the filters change.
  useEffect(() => { setPage(0); }, [group, langs, q]);

  const filtered = useMemo(() => {
    const qTrim = q.trim();
    const ql = qTrim.toLowerCase();
    return (channels ?? [])
      .filter((c) => langs.size === 0 || cardLanguages(c).some((l) => langs.has(l)))
      .filter((c) => group === FAV ? favs.has(c.id) : group === "All" ? true : c.group === group)
      .filter((c) => !ql || c.name.toLowerCase().includes(ql) || String(c.channelNumber) === qTrim);
  }, [channels, group, favs, langs, q]);
  // Paginate so we only fetch EPG for the ~15 channels currently on screen.
  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const curPage = Math.min(page, pageCount - 1);
  const rows = filtered.slice(curPage * PAGE_SIZE, curPage * PAGE_SIZE + PAGE_SIZE);

  if (!channels) return <div className="empty-state">Loading guide…</div>;

  return (
    <div className="p-3 sm:p-5 lg:p-6 2xl:p-8 max-w-container mx-auto">
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 mb-4">
        <h2 className="shrink-0">TV guide {filtered.length > 0 && <span className="text-subtle text-base font-normal">· {filtered.length}</span>}</h2>
        {/* flex-wrap + justify-end so the controls reflow onto a new line instead of clipping off the edge. */}
        <div className="flex flex-wrap items-center justify-end gap-2 min-w-0">
          <div className="relative flex-1 min-w-[110px] sm:flex-none sm:w-60">
            <IconSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-subtle" size={16} />
            <input className="input pl-9" placeholder="Search channels…" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
          {/* Category is a dropdown on phones (matches Channels); the full tab strip returns at md. */}
          <div className="md:hidden"><CategoryMenu groups={groups} value={group} onChange={setGroup} favKey={FAV} /></div>
          <LanguageMenu available={languages} langs={langs} onToggle={toggleLang} onClear={clearLangs} />
        </div>
      </div>
      <div className="mb-3 overflow-x-auto no-scrollbar hidden md:block">
        <div className="tabs w-max">
          {groups.map((g) => (
            <button key={g} className={`tab whitespace-nowrap ${group === g ? "active" : ""}`} onClick={() => setGroup(g)}>{g}</button>
          ))}
        </div>
      </div>
      {rows.length === 0 ? (
        <div className="empty-state">{group === FAV ? "No favourites yet." : "No channels here."}</div>
      ) : (
        <>
          <div className="grid gap-3">
            {rows.map((c) => {
              const targetId = feedFor(c);
              return <GuideRow key={c.id} channel={c} channelId={targetId} nowMs={nowMs} onPlay={() => nav(`/watch/${targetId}`)} />;
            })}
          </div>
          {pageCount > 1 && (
            <div className="flex items-center justify-center gap-4 mt-5">
              <button className="btn-secondary btn-sm" disabled={curPage === 0} onClick={() => setPage(curPage - 1)}>← Previous</button>
              <span className="text-muted text-sm tabular-nums">Page {curPage + 1} of {pageCount}</span>
              <button className="btn-secondary btn-sm" disabled={curPage >= pageCount - 1} onClick={() => setPage(curPage + 1)}>Next →</button>
            </div>
          )}
        </>
      )}
    </div>
  );
}

function GuideRow({ channel, channelId, nowMs, onPlay }: { channel: Channel; channelId: string; nowMs: number; onPlay: () => void }) {
  const [programs, setPrograms] = useState<EpgProgram[]>([]);
  useEffect(() => {
    let live = true;
    api.epg(channelId).then((r) => { if (live) setPrograms(r.programs); }).catch(() => {});
    return () => { live = false; };
  }, [channelId]);

  const now = programs.find((p) => p.startMs <= nowMs && p.stopMs > nowMs) ?? null;
  const next = programs.find((p) => p.startMs > (now?.startMs ?? nowMs)) ?? null;
  const prog = now && now.stopMs > now.startMs ? Math.max(0, Math.min(1, (nowMs - now.startMs) / (now.stopMs - now.startMs))) : 0;

  return (
    <button
      onClick={onPlay}
      className="card card-hover w-full min-w-0 !p-4 flex flex-col lg:flex-row lg:items-center gap-4 text-left"
    >
      {/* Channel logo and channel name */}
      <div className="flex items-center gap-3 lg:w-60 shrink-0 min-w-0">
        <ChannelLogo src={channel.logoUrl} name={channel.name} className="h-12 w-16 sm:h-12 sm:w-20" />
        <div className="min-w-0 flex-1">
          <div className="text-sm sm:text-base font-semibold text-fg truncate">{channel.name}</div>
          {channel.channelNumber > 0 && (
            <div className="text-subtle text-xs truncate tabular-nums mt-0.5">
              Ch {channel.channelNumber}
            </div>
          )}
        </div>
      </div>

      {/* Live program preview image, title, and details */}
      <div className="flex-1 min-w-0 flex items-start gap-3">
        <ProgramPreview
          poster={now?.poster}
          title={now?.title ?? channel.name}
          channelName={channel.name}
          logoUrl={channel.logoUrl}
          label={now ? "Live" : undefined}
          className="w-24 sm:w-28 aspect-video"
          compact
        />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-subtle tabular-nums">
            <span className="text-error font-semibold">Live</span>
            {now ? (
              <>
                <span>·</span>
                <span>{fmt(now.startMs)}–{fmt(now.stopMs)}</span>
                {now.episodeNum ? <><span>·</span><span>Ep {now.episodeNum}</span></> : null}
                {now.rating ? <><span>·</span><span>{now.rating}</span></> : null}
              </>
            ) : null}
          </div>
          <div className="text-sm font-semibold text-fg truncate mt-0.5">
            {now ? now.title : "Live broadcast"}
          </div>
          <p className="text-xs text-muted line-clamp-2 mt-0.5 leading-snug">
            {now?.description || "Programme details are not listed in the current guide."}
          </p>
          {now && (
            <div className="progress mt-2">
              <div className="bar" style={{ width: `${prog * 100}%` }} />
            </div>
          )}
        </div>
      </div>

      {/* Next program preview image and details */}
      <div className="min-w-0 lg:w-80 xl:w-96 shrink-0 border-t border-border pt-3 lg:border-t-0 lg:pt-0 flex items-start gap-3">
        <ProgramPreview
          poster={next?.poster}
          title={next?.title ?? "Up next"}
          channelName={channel.name}
          logoUrl={channel.logoUrl}
          label="Next"
          className="w-20 sm:w-24 aspect-video"
          compact
        />
        <div className="min-w-0 flex-1">
          <div className="text-xs text-subtle tabular-nums truncate">
            <span className="font-medium text-muted">Next</span>
            {next ? ` · ${fmt(next.startMs)}–${fmt(next.stopMs)}` : ""}
            {next?.episodeNum ? ` · Ep ${next.episodeNum}` : ""}
          </div>
          <div className="text-sm font-medium text-fg truncate mt-0.5">
            {next ? next.title : "No upcoming programme info"}
          </div>
          <p className="text-xs text-muted line-clamp-2 mt-0.5 leading-snug">
            {next?.description || "Upcoming broadcast details are not yet published."}
          </p>
        </div>
      </div>
    </button>
  );
}

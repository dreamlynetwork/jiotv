import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { Routes, Route, Navigate, NavLink, Outlet, useNavigate } from "react-router-dom";
import { api, API_BASE, apiUrl, type AccessCode, type Channel, type CustomPlaylist, type ProblemReport } from "./api";
import { WatchPage } from "./Player";
import { GuidePage } from "./Guide";
import {
  IconTv, IconUser, IconLogOut, IconSun, IconMoon, IconStar, IconSearch,
  IconCopy, IconPlus, IconTrash, IconRefresh, IconCheck, IconGuide, IconDownload, IconList, categoryIcon,
} from "./Icons";
import { useLangFilter, LanguageMenu, usePrefQuality, QualitySelect, CategoryMenu } from "./lang";
import { loadChannels, invalidateClientChannels, cardLanguages, feedFor, readRecent, type Card } from "./channels";
import { ChannelLogo } from "./ProgramVisuals";
import { SplashScreen } from "./SplashScreen";

/* ── theme ─────────────────────────────────────────────────────────────── */
type ThemeMode = "dark" | "light";
type ThemeCtx = { theme: ThemeMode; setTheme: (t: ThemeMode) => void; toggle: () => void };
const ThemeContext = createContext<ThemeCtx | null>(null);

function readInitialTheme(): ThemeMode {
  const attr = document.documentElement.getAttribute("data-theme");
  if (attr === "light" || attr === "dark") return attr;
  try {
    const saved = localStorage.getItem("theme");
    if (saved === "light" || saved === "dark") return saved;
  } catch {}
  return window.matchMedia?.("(prefers-color-scheme: light)").matches ? "light" : "dark";
}

function applyTheme(next: ThemeMode) {
  document.documentElement.setAttribute("data-theme", next);
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute("content", next === "light" ? "#ffffff" : "#121212");
}

function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = useState<ThemeMode>(readInitialTheme);

  const setTheme = useCallback((next: ThemeMode) => {
    applyTheme(next);
    try { localStorage.setItem("theme", next); } catch {}
    setThemeState(next);
  }, []);

  const toggle = useCallback(() => {
    setThemeState((cur) => {
      const next: ThemeMode = cur === "dark" ? "light" : "dark";
      applyTheme(next);
      try { localStorage.setItem("theme", next); } catch {}
      return next;
    });
  }, []);

  useEffect(() => {
    applyTheme(theme);
  }, [theme]);

  // Follow OS scheme changes only when the user hasn't saved an explicit choice, and sync across tabs.
  useEffect(() => {
    const mq = window.matchMedia?.("(prefers-color-scheme: light)");
    const onScheme = (e: MediaQueryListEvent) => {
      try {
        const saved = localStorage.getItem("theme");
        if (saved === "light" || saved === "dark") return;
      } catch {}
      const next: ThemeMode = e.matches ? "light" : "dark";
      applyTheme(next);
      setThemeState(next);
    };
    const onStorage = (e: StorageEvent) => {
      if (e.key === "theme" && (e.newValue === "light" || e.newValue === "dark")) {
        applyTheme(e.newValue);
        setThemeState(e.newValue);
      } else if (e.key === "accent" && e.newValue && ACCENT_NAMES.has(e.newValue)) {
        document.documentElement.setAttribute("data-accent", e.newValue);
      }
    };
    mq?.addEventListener("change", onScheme);
    window.addEventListener("storage", onStorage);
    return () => {
      mq?.removeEventListener("change", onScheme);
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  const value = useMemo(() => ({ theme, setTheme, toggle }), [theme, setTheme, toggle]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

function useTheme(): ThemeCtx {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error("useTheme must be used inside ThemeProvider");
  return ctx;
}

/* ── root ──────────────────────────────────────────────────────────────── */
export default function App() {
  return (
    <ThemeProvider>
      <AppShell />
    </ThemeProvider>
  );
}

function AppShell() {
  const [authed, setAuthed] = useState<boolean | null>(null);
  const [state, setState] = useState<{ needsSetup: boolean; authEnabled: boolean } | null>(null);
  const [showSplash, setShowSplash] = useState(true);
  const handleSplashDone = useCallback(() => setShowSplash(false), []);

  useEffect(() => {
    api.setupState().then(setState).catch(() => setState({ needsSetup: false, authEnabled: false }));
    api.adminStatus().then(() => setAuthed(true)).catch(() => setAuthed(false));
  }, []);

  const ready = authed !== null && state !== null;
  let content: React.ReactNode = null;
  if (ready) {
    if (state.needsSetup && !authed) {
      content = <SetupWizard onDone={() => { setState({ needsSetup: false, authEnabled: true }); setAuthed(true); }} />;
    } else if (state.authEnabled && !authed) {
      content = <Login onLogin={() => setAuthed(true)} />;
    } else {
      content = (
        <Routes>
          <Route element={<Layout onLogout={() => setAuthed(false)} />}>
            <Route index element={<Navigate to="/channels" replace />} />
            <Route path="channels" element={<Channels />} />
            <Route path="guide" element={<GuidePage />} />
            <Route path="watch/:id" element={<WatchPage />} />
            <Route path="account" element={<Account />} />
            <Route path="*" element={<Navigate to="/channels" replace />} />
          </Route>
        </Routes>
      );
    }
  }

  return (
    <>
      {content}
      {showSplash && <SplashScreen ready={ready} onDone={handleSplashDone} />}
    </>
  );
}

/* ── auth screens ──────────────────────────────────────────────────────── */
function Centered({ children }: { children: React.ReactNode }) {
  return <div className="grid place-items-center h-full p-6"><div className="card w-full max-w-sm">{children}</div></div>;
}

function SetupWizard({ onDone }: { onDone: () => void }) {
  const [pw, setPw] = useState(""); const [pw2, setPw2] = useState("");
  const [err, setErr] = useState(""); const [busy, setBusy] = useState(false);
  const go = async (fn: () => Promise<unknown>) => { setErr(""); setBusy(true); try { await fn(); onDone(); } catch (e: any) { setErr(e.message); } finally { setBusy(false); } };
  const create = () => pw.length < 4 ? setErr("Use at least 4 characters.") : pw !== pw2 ? setErr("Passwords don’t match.") : go(() => api.setup({ password: pw }));
  return (
    <Centered>
      <img src="/dreamly5tv.png" alt="Dreamly5 LIVE TV" className="h-12 w-auto object-contain mb-3 block" />
      <h1>Welcome</h1>
      <p className="text-muted text-sm mt-1 mb-5">First run — set an admin password (saved on the server, no <code>.env</code>).</p>
      <label className="text-sm text-muted">Admin password</label>
      <input className="input mt-1.5" type="password" value={pw} onChange={(e) => setPw(e.target.value)} />
      <label className="text-sm text-muted mt-3 block">Confirm password</label>
      <input className="input mt-1.5" type="password" value={pw2} onChange={(e) => setPw2(e.target.value)} onKeyDown={(e) => e.key === "Enter" && create()} />
      <button className="btn-primary w-full mt-4" disabled={busy} onClick={create}>Create &amp; continue</button>
      <button className="btn-secondary w-full mt-2" disabled={busy} onClick={() => go(() => api.setup({ disableAuth: true }))}>Continue without a password</button>
      <p className="text-subtle text-xs mt-2">No password = open dashboard on your network. Fine for a home LAN; don’t expose it to the internet without one.</p>
      {err && <p className="text-error text-sm mt-3">{err}</p>}
    </Centered>
  );
}

function Login({ onLogin }: { onLogin: () => void }) {
  const [pw, setPw] = useState(""); const [err, setErr] = useState(""); const [busy, setBusy] = useState(false);
  const submit = async () => { setErr(""); setBusy(true); try { await api.login(pw); onLogin(); } catch (e: any) { setErr(e.message); } finally { setBusy(false); } };
  return (
    <Centered>
      <img src="/dreamly5tv.png" alt="Dreamly5 LIVE TV" className="h-12 w-auto object-contain mb-3 block" />
      <p className="text-muted text-sm mt-1 mb-5">Sign in to the dashboard.</p>
      <label className="text-sm text-muted">Admin password or master key</label>
      <input className="input mt-1.5" type="password" value={pw} onChange={(e) => setPw(e.target.value)} onKeyDown={(e) => e.key === "Enter" && submit()} />
      <button className="btn-primary w-full mt-4" disabled={busy} onClick={submit}>{busy ? "Signing in…" : "Sign in"}</button>
      {err && <p className="text-error text-sm mt-3">{err}</p>}
    </Centered>
  );
}

/* ── layout (header + nav) ─────────────────────────────────────────────── */
function Layout({ onLogout }: { onLogout: () => void }) {
  const { theme, toggle } = useTheme();
  const logout = async () => { try { await api.logout(); } catch {} onLogout(); };
  const link = ({ isActive }: { isActive: boolean }) => `tab ${isActive ? "active" : ""}`;
  return (
    <div className="h-full flex flex-col">
      <header className="flex items-center gap-2 sm:gap-4 px-3 sm:px-5 h-14 border-b border-border shrink-0">
        <NavLink to="/channels" className="flex items-center shrink-0" aria-label="Dreamly5 LIVE TV">
          <img src="/dreamly5tv.png" alt="Dreamly5 LIVE TV" className="h-9 sm:h-10 w-auto object-contain block" />
        </NavLink>
        {/* On phones the nav sits on the right (theme/logout are hidden); on desktop it follows the logo. */}
        <nav className="min-w-0 overflow-x-auto no-scrollbar ml-auto md:ml-2">
          <div className="tabs">
            <NavLink to="/channels" className={link}><IconTv size={15} /> <span className="hidden sm:inline">Channels</span></NavLink>
            <NavLink to="/guide" className={link}><IconGuide size={15} /> <span className="hidden sm:inline">Guide</span></NavLink>
            <NavLink to="/account" className={link}><IconUser size={15} /> <span className="hidden sm:inline">Account</span></NavLink>
          </div>
        </nav>
        {/* Theme toggle stays available on mobile and desktop; logout stays desktop-only to keep phone headers clean. */}
        <div className="flex md:ml-auto items-center gap-1 sm:gap-2 shrink-0">
          <button
            className="icon-btn"
            title={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
            aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
            onClick={toggle}
          >
            {theme === "dark" ? <IconSun /> : <IconMoon />}
          </button>
          <button className="icon-btn hidden md:inline-grid" title="Log out" aria-label="Log out" onClick={logout}><IconLogOut /></button>
        </div>
      </header>
      {/* stable both-edges keeps left/right gutters equal whether or not a scrollbar is present —
          otherwise the vertical scrollbar eats the right gutter and the page looks shifted left. */}
      <main className="flex-1 min-h-0 overflow-y-auto [scrollbar-gutter:stable_both-edges]"><Outlet /></main>
    </div>
  );
}

/* ── channels ──────────────────────────────────────────────────────────── */
function Channels() {
  const nav = useNavigate();
  const [cards, setCards] = useState<Card[] | null>(null);
  const [err, setErr] = useState(""); const [group, setGroup] = useState("All");
  const [q, setQ] = useState(""); const [favs, setFavs] = useState<Set<string>>(new Set());
  const [langs, toggleLang, clearLangs] = useLangFilter();
  const [prefQ, setPrefQ] = usePrefQuality();
  const FAV = "Favorites", RECENT = "Recent";
  const recent = useMemo(readRecent, []);

  useEffect(() => {
    loadChannels().then((r) => setCards(r.cards)).catch((e) => setErr(e.message));
    api.favorites().then((r) => { const s = new Set(r.ids); setFavs(s); if (s.size) setGroup(FAV); }).catch(() => {});
  }, []);

  const toggleFav = async (id: string) => {
    let added = false;
    setFavs((prev) => {
      const next = new Set(prev);
      if (next.has(id)) { next.delete(id); added = false; } else { next.add(id); added = true; }
      return next;
    });
    try {
      await api.toggleFavorite(id);
    } catch {
      setFavs((prev) => {
        const rollback = new Set(prev);
        if (added) rollback.delete(id); else rollback.add(id);
        return rollback;
      });
    }
  };
  const groups = useMemo(() => [FAV, ...(recent.length ? [RECENT] : []), "All", ...Array.from(new Set((cards ?? []).map((c) => c.group))).sort()], [cards, recent]);
  const languages = useMemo(() => Array.from(new Set((cards ?? []).flatMap(cardLanguages))).sort(), [cards]);
  const filtered = useMemo(() => {
    const qTrim = q.trim();
    const ql = qTrim.toLowerCase();
    const inGroup = group === RECENT
      ? recent.map((id) => (cards ?? []).find((c) => c.id === id)).filter((c): c is Card => !!c)
      : (cards ?? []).filter((c) => group === FAV ? favs.has(c.id) : group === "All" || c.group === group);
    return inGroup
      .filter((c) => langs.size === 0 || cardLanguages(c).some((l) => langs.has(l)))
      .filter((c) => !ql || c.name.toLowerCase().includes(ql) || String(c.channelNumber) === qTrim);
  }, [cards, group, q, favs, langs, recent]);

  if (err) return <div className="empty-state">Couldn’t load channels: {err}</div>;
  if (!cards) return <div className="empty-state">Loading channels…</div>;

  return (
    <div className="flex h-full min-h-0">
      {/* Desktop category rail — hidden on phone/tablet where the toolbar strip takes over. */}
      <aside className="hidden md:block w-52 shrink-0 border-r border-border overflow-y-auto py-3 px-2">
        {groups.map((g) => {
          const Ico = g === FAV || g === RECENT ? null : categoryIcon(g);
          const active = group === g;
          return (
            <button key={g} onClick={() => setGroup(g)}
              className={`flex items-center gap-2.5 w-full text-left px-3 py-2 rounded-md text-sm truncate transition-colors ${active ? "bg-surface-2 text-fg" : "text-muted hover:text-fg hover:bg-surface-hover"}`}>
              {g === FAV ? <IconStar size={15} filled={active} className="shrink-0" /> : g === RECENT ? <IconRefresh size={15} className="shrink-0 opacity-80" /> : Ico && <Ico size={15} className="shrink-0 opacity-80" />}
              <span className="truncate">{g}</span>
            </button>
          );
        })}
      </aside>
      <section className="flex-1 min-w-0 overflow-y-auto">
        {/* Solid (not backdrop-blur): a backdrop-filter ancestor becomes the containing block for
            position:fixed, which would break the mobile language bottom-sheet's bottom anchoring. */}
        <div className="sticky top-0 z-10 bg-bg border-b border-border px-3 sm:px-6 lg:px-8 py-3 flex flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-[140px] max-w-sm">
            <IconSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-subtle" size={16} />
            <input className="input pl-9" placeholder="Search name or number…" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
          {/* Phone/tablet category picker — the desktop rail's replacement, as a compact dropdown. */}
          <div className="md:hidden"><CategoryMenu groups={groups} value={group} onChange={setGroup} favKey={FAV} /></div>
          <QualitySelect value={prefQ} onChange={setPrefQ} />
          <LanguageMenu available={languages} langs={langs} onToggle={toggleLang} onClear={clearLangs} />
        </div>
        {filtered.length === 0 ? (
          <div className="empty-state">{group === FAV ? "No favourites yet — hover a channel and tap the star." : "No channels match."}</div>
        ) : (
          <div className="channel-grid p-3 sm:p-5 lg:p-6 2xl:p-8 max-w-container mx-auto">
            {filtered.map((c) => (
              <div key={c.id} className="relative group min-w-0">
                <button onClick={() => nav(`/watch/${feedFor(c)}`)}
                  className="card card-hover channel-card w-full !pt-7 !px-2.5 !pb-3 flex flex-col items-center gap-2 aspect-[4/5] justify-center min-w-0">
                  <ChannelLogo src={c.logoUrl} name={c.name} className="channel-card-logo w-full h-16 sm:h-[72px]" />
                  <div className="channel-card-name text-sm text-center font-medium leading-snug line-clamp-2 w-full px-0.5">{c.name}</div>
                  <div className="channel-card-meta text-subtle text-xs text-center line-clamp-1 w-full">
                    {c.variants ? `${c.variants.length} languages` : c.group}
                  </div>
                </button>
                {c.channelNumber > 0 && <span className="channel-card-num absolute top-1.5 left-2 sm:top-2 text-subtle text-xs tabular-nums">Ch {c.channelNumber}</span>}
                <button onClick={() => toggleFav(c.id)} title="Favourite"
                  className={`absolute top-1.5 right-1.5 sm:top-2 sm:right-2 ${favs.has(c.id) ? "text-accent" : "text-subtle opacity-0 group-hover:opacity-100 focus-visible:opacity-100"} transition-opacity`}>
                  <IconStar size={17} filled={favs.has(c.id)} />
                </button>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

/* ── account ───────────────────────────────────────────────────────────── */
type AdminStatus = { loggedIn: boolean; mobile: string; updatedAt: number; crmid: string; userId: string; uniqueId: string; deviceId: string; hasRefreshToken: boolean };
function Account() {
  const [st, setSt] = useState<AdminStatus | null>(null);
  const [mobile, setMobile] = useState(""); const [otp, setOtp] = useState("");
  const [step, setStep] = useState<1 | 2>(1);
  const [msg, setMsg] = useState<{ text: string; ok: boolean } | null>(null);
  const [authEnabled, setAuthEnabled] = useState(false); const [newPw, setNewPw] = useState("");
  const [playlistVersion, setPlaylistVersion] = useState(0);

  const refresh = () => api.adminStatus().then(setSt).catch(() => {});
  useEffect(() => { refresh(); api.setupState().then((s) => setAuthEnabled(s.authEnabled)).catch(() => {}); }, []);
  const run = async (fn: () => Promise<unknown>, ok: string) => {
    setMsg(null); try { await fn(); setMsg({ text: ok, ok: true }); refresh(); } catch (e: any) { setMsg({ text: e.message, ok: false }); }
  };

  return (
    <div className="px-4 sm:px-6 py-6 sm:py-8">
      <div className="mx-auto w-full max-w-6xl">
        <h2 className="mb-5">Account &amp; settings</h2>
        {/* Two independent columns, each stacking its own cards — so there are never uneven-height
            gaps between them. Balanced so both columns end at roughly the same height. */}
        <div className="flex flex-col lg:flex-row gap-5 items-start">
          {/* Column A */}
          <div className="flex-1 min-w-0 flex flex-col gap-5">
            <div className="card">
              <div className="flex items-center justify-between">
                <h3>Jio account</h3>
                <span className={`badge ${st?.loggedIn ? "badge-success" : "badge-error"}`}>{st?.loggedIn ? "Signed in" : "Not signed in"}</span>
              </div>
              <div className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 mt-4 text-sm">
                <span className="text-muted">Mobile</span><span className="text-right">{st?.mobile || "—"}</span>
                <span className="text-muted">Subscriber ID</span><span className="text-right font-mono text-xs break-all">{st?.crmid || "—"}</span>
                <span className="text-muted">User ID</span><span className="text-right font-mono text-xs break-all">{st?.userId || "—"}</span>
                <span className="text-muted">Unique ID</span><span className="text-right font-mono text-xs break-all">{st?.uniqueId || "—"}</span>
                <span className="text-muted">Device ID</span><span className="text-right font-mono text-xs break-all">{st?.deviceId || "—"}</span>
                <span className="text-muted">Auto-refresh</span>
                <span className="text-right">{st?.loggedIn ? (st?.hasRefreshToken ? <span className="text-success">Ready</span> : <span className="text-warning">Re-login needed</span>) : "—"}</span>
                <span className="text-muted">Tokens updated</span><span className="text-right">{st?.updatedAt ? new Date(st.updatedAt).toLocaleString() : "—"}</span>
              </div>
              <div className="flex gap-2 mt-5">
                <button className="btn-secondary" onClick={() => run(api.refresh, "Tokens refreshed.")}><IconRefresh /> Refresh</button>
                <button className="btn-ghost" onClick={() => run(api.logoutJio, "Jio account signed out.")}>Sign out Jio</button>
              </div>
            </div>
            <HttpsCard />
            <AppearanceCard />
          </div>

          {/* Column B */}
          <div className="flex-1 min-w-0 flex flex-col gap-5">
            <div className="card">
              <h3>Sign in to Jio</h3>
              {step === 1 ? (
                <div className="flex flex-wrap gap-2 mt-3">
                  <input className="input flex-1 min-w-[180px]" inputMode="numeric" placeholder="10-digit mobile number" value={mobile} onChange={(e) => setMobile(e.target.value)} />
                  <button className="btn-primary shrink-0" onClick={() => run(async () => { await api.sendOtp(mobile); setStep(2); }, "OTP sent.")}>Send OTP</button>
                </div>
              ) : (
                <div className="flex flex-wrap gap-2 mt-3">
                  <input className="input flex-1 min-w-[140px]" inputMode="numeric" placeholder="Enter OTP" value={otp} onChange={(e) => setOtp(e.target.value)} />
                  <button className="btn-primary shrink-0" onClick={() => run(async () => { await api.verifyOtp(mobile, otp); setStep(1); setOtp(""); }, "Signed in — all TVs will pick this up.")}>Verify</button>
                  <button className="btn-ghost shrink-0" onClick={() => setStep(1)}>Back</button>
                </div>
              )}
              {msg && <p className={`text-sm mt-3 ${msg.ok ? "text-success" : "text-error"}`}>{msg.text}</p>}
            </div>
            <EpgCard />
            <div className="card">
              <h3>Security</h3>
              {authEnabled ? (
                <div className="mt-2">
                  <p className="text-muted text-sm mb-3">Dashboard is password-protected.</p>
                  <button className="btn-secondary" onClick={() => run(async () => { await api.disableAuth(); setAuthEnabled(false); }, "Password removed — dashboard is open.")}>Remove password</button>
                </div>
              ) : (
                <div className="mt-2">
                  <p className="text-muted text-sm mb-3">No password — open on your network (fine for a home LAN).</p>
                  <div className="flex gap-2">
                    <input className="input" type="password" placeholder="New password" value={newPw} onChange={(e) => setNewPw(e.target.value)} />
                    <button className="btn-secondary shrink-0" onClick={() => run(async () => { await api.setPassword(newPw); setNewPw(""); setAuthEnabled(true); }, "Password set.")}>Set password</button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Wide panels that need the full row. */}
        <div className="grid gap-5 mt-5">
          <CodesCard />
          <CustomPlaylistsCard onChanged={() => setPlaylistVersion((v) => v + 1)} />
          <M3uCard refreshKey={playlistVersion} />
          <ReportsCard />
        </div>
      </div>
    </div>
  );
}

/* ── Problem reports (crashes / ANRs uploaded by the TV apps) ──────────── */
function ReportsCard() {
  const [reports, setReports] = useState<ProblemReport[]>([]);
  const load = () => api.reports().then((r) => setReports(r.reports)).catch(() => {});
  useEffect(() => { load(); }, []);
  if (reports.length === 0) return null;
  return (
    <div className="card">
      <h3>Problem reports</h3>
      <p className="text-muted text-sm mt-1">Crashes and freezes sent by your TVs (newest first, last 50 kept). Tokens are removed before they're stored.</p>
      <div className="flex flex-col gap-2 mt-4">
        {reports.map((r) => (
          <details key={r.id} className="rounded-lg border border-[var(--border)] p-3 min-w-0">
            <summary className="cursor-pointer text-sm flex flex-wrap gap-x-3 gap-y-1 items-center">
              <span className={`badge ${r.kind === "crash" || r.kind === "native" ? "badge-error" : "badge-accent"}`}>{r.kind}</span>
              <span>{new Date(r.at).toLocaleString()}</span>
              <span className="text-muted">{r.device} · Android {r.android} · v{r.appVersion}</span>
              <button className="icon-btn !w-8 !h-8 !border-0 hover:!text-error ml-auto" title="Delete"
                onClick={async (e) => { e.preventDefault(); try { await api.deleteReport(r.id); } catch {} load(); }}><IconTrash /></button>
            </summary>
            <pre className="mt-3 text-xs whitespace-pre-wrap break-all max-h-96 overflow-auto">{r.text}</pre>
          </details>
        ))}
      </div>
    </div>
  );
}

/* ── TV access codes ───────────────────────────────────────────────────── */
function CodesCard() {
  const [codes, setCodes] = useState<AccessCode[]>([]);
  const [name, setName] = useState(""); const [manual, setManual] = useState("");
  const [err, setErr] = useState(""); const [copied, setCopied] = useState<string | null>(null);
  const [confirming, setConfirming] = useState<string | null>(null);

  const load = () => api.codes().then((r) => setCodes(r.codes)).catch(() => {});
  useEffect(() => { load(); }, []);
  const add = async () => {
    setErr("");
    try { await api.addCode({ name: name || "TV", code: manual.trim() || undefined }); setName(""); setManual(""); load(); }
    catch (e: any) { setErr(e.message); }
  };
  const copy = async (code: string) => { try { await navigator.clipboard.writeText(code); setCopied(code); setTimeout(() => setCopied(null), 1500); } catch {} };

  return (
    <div className="card">
      <h3>TV access codes</h3>
      <p className="text-muted text-sm mt-1">Short codes to connect each TV. Give one per device so you can revoke it later.</p>
      {codes.length > 0 && (
        <div className="overflow-x-auto">
          <table className="table mt-4 min-w-[320px]">
            <thead><tr><th>Name</th><th>Code</th><th></th></tr></thead>
            <tbody>
              {codes.map((c) => (
                <tr key={c.code}>
                  <td>{c.name}</td>
                  <td><span className="font-mono tracking-widest">{c.code}</span></td>
                  <td className="text-right whitespace-nowrap">
                    {confirming === c.code ? (
                      <span className="inline-flex items-center gap-1">
                        <button className="btn-secondary btn-sm !text-error" onClick={async () => {
                          setErr("");
                          setConfirming(null);
                          try { await api.deleteCode(c.code); } catch (e: any) { setErr(e.message || "Delete failed"); }
                          load();
                        }}>Confirm</button>
                        <button className="btn-ghost btn-sm" onClick={() => setConfirming(null)}>Cancel</button>
                      </span>
                    ) : (
                      <>
                        <button className="icon-btn !w-8 !h-8 !border-0" title="Copy" onClick={() => copy(c.code)}>{copied === c.code ? <IconCheck className="text-success" /> : <IconCopy />}</button>
                        <button className="icon-btn !w-8 !h-8 !border-0 hover:!text-error" title="Delete" onClick={() => setConfirming(c.code)}><IconTrash /></button>
                      </>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <div className="flex flex-wrap items-end gap-2 mt-4">
        <div className="grow min-w-[160px]"><label className="text-sm text-muted">Device name</label><input className="input mt-1" placeholder="e.g. Living Room TV" value={name} onChange={(e) => setName(e.target.value)} /></div>
        <div className="w-40"><label className="text-sm text-muted">Code (optional)</label><input className="input mt-1 font-mono" placeholder="auto-generate" value={manual} onChange={(e) => setManual(e.target.value)} /></div>
        <button className="btn-primary" onClick={add}><IconPlus /> Add</button>
      </div>
      {err && <p className="text-error text-sm mt-2">{err}</p>}
    </div>
  );
}

/* ── M3U playlist builder (for VLC / TiviMate / OTT Navigator) ─────────── */
const QUALITIES = [
  { v: "auto", label: "Auto (adaptive)" },
  { v: "1080", label: "Up to 1080p" },
  { v: "720", label: "Up to 720p" },
  { v: "480", label: "Up to 480p" },
  { v: "360", label: "Up to 360p" },
];

function useToggleSet(): [Set<string>, (v: string) => void] {
  const [set, setSet] = useState<Set<string>>(new Set());
  const toggle = (v: string) => setSet((s) => { const n = new Set(s); n.has(v) ? n.delete(v) : n.add(v); return n; });
  return [set, toggle];
}

/** Compact checkbox list used for the language / category pickers. */
function CheckList({ options, selected, onToggle }: { options: string[]; selected: Set<string>; onToggle: (v: string) => void }) {
  return (
    <div className="grid grid-cols-2 gap-x-2 gap-y-0.5 max-h-44 overflow-auto rounded-md border border-border p-2 bg-surface-2">
      {options.map((o) => (
        <button key={o} onClick={() => onToggle(o)} className="flex items-center gap-2 min-w-0 text-left px-1.5 py-1 rounded-md text-sm hover:bg-surface-hover">
          <span className={`w-4 h-4 shrink-0 rounded grid place-items-center border ${selected.has(o) ? "bg-accent border-accent" : "border-border-strong"}`}>{selected.has(o) && <IconCheck size={12} className="text-accent-fg" />}</span>
          <span className="truncate">{o}</span>
        </button>
      ))}
    </div>
  );
}

const MAX_M3U_UPLOAD_BYTES = 5 * 1024 * 1024;

function CustomPlaylistsCard({ onChanged }: { onChanged: () => void }) {
  const [playlists, setPlaylists] = useState<CustomPlaylist[]>([]);
  const [mode, setMode] = useState<"url" | "upload">("url");
  const [urlName, setUrlName] = useState("");
  const [url, setUrl] = useState("");
  const [uploadName, setUploadName] = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ text: string; ok: boolean } | null>(null);

  const load = useCallback(() => {
    api.customPlaylists().then((r) => setPlaylists(r.playlists ?? [])).catch(() => {});
  }, []);
  useEffect(() => { load(); }, [load]);

  const notifyUpdated = () => {
    invalidateClientChannels();
    onChanged();
  };

  const addUrl = async () => {
    setMsg(null);
    const trimmed = url.trim();
    if (!trimmed || !/^https?:\/\//i.test(trimmed)) {
      setMsg({ text: "Enter a valid http:// or https:// M3U playlist URL.", ok: false });
      return;
    }
    setBusy(true);
    try {
      const r = await api.addPlaylistUrl(urlName.trim(), trimmed);
      setPlaylists(r.playlists ?? []);
      setUrlName("");
      setUrl("");
      setMsg({ text: `Added "${r.playlist.name}" (${r.playlist.channelCount} channels).`, ok: true });
      notifyUpdated();
    } catch (e: any) {
      setMsg({ text: e?.message || "Failed to add playlist URL.", ok: false });
    } finally {
      setBusy(false);
    }
  };

  const onFilePick = (e: React.ChangeEvent<HTMLInputElement>) => {
    setMsg(null);
    const file = e.target.files?.[0] ?? null;
    if (!file) {
      setSelectedFile(null);
      return;
    }
    if (file.size > MAX_M3U_UPLOAD_BYTES) {
      setSelectedFile(null);
      e.target.value = "";
      setMsg({ text: "Playlist file is larger than 5 MB.", ok: false });
      return;
    }
    setSelectedFile(file);
    if (!uploadName.trim()) {
      setUploadName(file.name.replace(/\.(m3u8?|txt)$/i, ""));
    }
  };

  const uploadFile = async () => {
    setMsg(null);
    if (!selectedFile) {
      setMsg({ text: "Select an .m3u or .m3u8 playlist file first.", ok: false });
      return;
    }
    setBusy(true);
    try {
      const content = await selectedFile.text();
      if (!content.trim()) {
        setMsg({ text: "The selected playlist file is empty.", ok: false });
        return;
      }
      const r = await api.uploadPlaylist(uploadName.trim(), selectedFile.name, content);
      setPlaylists(r.playlists ?? []);
      setUploadName("");
      setSelectedFile(null);
      if (fileInputRef.current) fileInputRef.current.value = "";
      setMsg({ text: `Uploaded "${r.playlist.name}" (${r.playlist.channelCount} channels).`, ok: true });
      notifyUpdated();
    } catch (e: any) {
      setMsg({ text: e?.message || "Failed to upload playlist file.", ok: false });
    } finally {
      setBusy(false);
    }
  };

  const refreshUrls = async () => {
    setMsg(null);
    setBusy(true);
    try {
      const r = await api.refreshPlaylists();
      setPlaylists(r.playlists ?? []);
      const summary = r.failed > 0
        ? `Refreshed ${r.updated} playlist${r.updated === 1 ? "" : "s"} (${r.failed} failed).`
        : `Refreshed ${r.updated} playlist${r.updated === 1 ? "" : "s"}.`;
      setMsg({ text: summary, ok: r.failed === 0 });
      notifyUpdated();
    } catch (e: any) {
      setMsg({ text: e?.message || "Failed to refresh playlists.", ok: false });
    } finally {
      setBusy(false);
    }
  };

  const remove = async (p: CustomPlaylist) => {
    setMsg(null);
    setBusy(true);
    try {
      const r = await api.deletePlaylist(p.id);
      setPlaylists(r.playlists ?? []);
      setMsg({ text: `Removed "${p.name}".`, ok: true });
      notifyUpdated();
    } catch (e: any) {
      setMsg({ text: e?.message || "Failed to remove playlist.", ok: false });
    } finally {
      setBusy(false);
    }
  };

  const hasRemote = playlists.some((p) => p.type === "url");

  return (
    <div className="card">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <IconPlus size={18} className="text-muted" />
          <h3>Import M3U playlists</h3>
        </div>
        {hasRemote && (
          <button className="btn-secondary btn-sm" disabled={busy} onClick={refreshUrls}>
            <IconRefresh size={14} /> Refresh URLs
          </button>
        )}
      </div>
      <p className="text-muted text-sm mt-1">
        Add a remote M3U playlist URL or upload a local <code>.m3u</code> / <code>.m3u8</code> file to load those channels into the player.
      </p>

      <div className="tabs mt-4" role="tablist" aria-label="Import M3U mode">
        <button
          type="button"
          role="tab"
          aria-selected={mode === "url"}
          className={`tab ${mode === "url" ? "active" : ""}`}
          onClick={() => { setMode("url"); setMsg(null); }}
        >
          Add URL
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mode === "upload"}
          className={`tab ${mode === "upload" ? "active" : ""}`}
          onClick={() => { setMode("upload"); setMsg(null); }}
        >
          Upload file
        </button>
      </div>

      {mode === "url" ? (
        <div className="grid grid-cols-1 md:grid-cols-[200px_minmax(0,1fr)_auto] gap-2.5 mt-4 items-end">
          <div>
            <label className="text-sm text-muted">Name (optional)</label>
            <input
              className="input mt-1"
              placeholder="e.g. Sports IPTV"
              value={urlName}
              onChange={(e) => setUrlName(e.target.value)}
            />
          </div>
          <div className="min-w-0">
            <label className="text-sm text-muted">Playlist M3U URL</label>
            <input
              className="input mt-1 font-mono text-sm"
              placeholder="https://example.com/playlist.m3u"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && !busy && void addUrl()}
            />
          </div>
          <button className="btn-primary shrink-0" disabled={busy} onClick={addUrl}>
            <IconPlus /> {busy ? "Adding…" : "Add URL"}
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-[200px_minmax(0,1fr)_auto] gap-2.5 mt-4 items-end">
          <div>
            <label className="text-sm text-muted">Name (optional)</label>
            <input
              className="input mt-1"
              placeholder="e.g. My M3U list"
              value={uploadName}
              onChange={(e) => setUploadName(e.target.value)}
            />
          </div>
          <div className="min-w-0">
            <label className="text-sm text-muted">M3U file (.m3u, .m3u8, max 5 MB)</label>
            <div className="mt-1 flex items-center gap-2">
              <input
                ref={fileInputRef}
                type="file"
                accept=".m3u,.m3u8,.txt,audio/x-mpegurl,application/vnd.apple.mpegurl,text/plain"
                onChange={onFilePick}
                className="input !h-auto !min-h-[36px] !py-1.5 text-sm file:mr-3 file:rounded file:border-0 file:bg-surface-hover file:px-2.5 file:py-1 file:text-xs file:font-medium file:text-fg hover:file:bg-accent hover:file:text-accent-fg"
              />
            </div>
          </div>
          <button className="btn-primary shrink-0" disabled={busy || !selectedFile} onClick={uploadFile}>
            <IconPlus /> {busy ? "Uploading…" : "Upload"}
          </button>
        </div>
      )}

      {msg && (
        <p className={`text-sm mt-3 ${msg.ok ? "text-success" : "text-error"}`}>{msg.text}</p>
      )}

      {playlists.length > 0 && (
        <div className="mt-4 divide-y divide-border rounded-lg border border-border overflow-hidden">
          {playlists.map((p) => (
            <div key={p.id} className="flex flex-wrap items-center justify-between gap-3 px-3.5 py-2.5 bg-surface-2/40">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-medium text-sm truncate">{p.name}</span>
                  <span className="badge">{p.type === "url" ? "URL" : "File"}</span>
                  <span className="text-xs text-subtle tabular-nums">{p.channelCount} channels</span>
                  {p.status === "error" && <span className="badge badge-error">Refresh error</span>}
                </div>
                <div className="text-xs text-muted font-mono truncate mt-0.5">
                  {p.type === "url" ? p.url : p.fileName}
                </div>
                {p.error && <div className="text-xs text-error mt-0.5">{p.error}</div>}
                {p.lastSync > 0 && (
                  <div className="text-[11px] text-subtle mt-0.5">
                    Updated {new Date(p.lastSync).toLocaleString()}
                  </div>
                )}
              </div>
              <button
                type="button"
                className="icon-btn !w-8 !h-8 !border-0 hover:!text-error shrink-0"
                title="Remove playlist"
                aria-label={`Remove ${p.name}`}
                disabled={busy}
                onClick={() => remove(p)}
              >
                <IconTrash />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function M3uCard({ refreshKey = 0 }: { refreshKey?: number }) {
  const [channels, setChannels] = useState<Channel[]>([]);
  const [codes, setCodes] = useState<AccessCode[]>([]);
  const [authEnabled, setAuthEnabled] = useState(false);
  const [code, setCode] = useState("");
  const [langs, toggleLang] = useToggleSet();
  const [cats, toggleCat] = useToggleSet();
  const [quality, setQuality] = useState("auto");
  const [onlyFav, setOnlyFav] = useState(false);
  const [epg, setEpg] = useState(true);
  const [catchup, setCatchup] = useState(true);
  const [hd, setHd] = useState(true);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    api.channels().then((r) => setChannels(r.channels)).catch(() => {});
  }, [refreshKey]);

  useEffect(() => {
    api.codes().then((r) => { setCodes(r.codes); if (r.codes[0]) setCode(r.codes[0].code); }).catch(() => {});
    api.setupState().then((s) => setAuthEnabled(s.authEnabled)).catch(() => {});
  }, []);

  const languages = useMemo(() => Array.from(new Set(channels.map((c) => c.language))).sort(), [channels]);
  const categories = useMemo(() => Array.from(new Set(channels.map((c) => c.group))).sort(), [channels]);
  const matchCount = useMemo(() => channels.filter((c) =>
    (langs.size === 0 || langs.has(c.language)) && (cats.size === 0 || cats.has(c.group))
  ).length, [channels, langs, cats]);

  const url = useMemo(() => {
    const p = new URLSearchParams();
    if (code) p.set("code", code);
    if (langs.size) p.set("lang", [...langs].join(","));
    if (cats.size) p.set("group", [...cats].join(","));
    if (quality !== "auto") p.set("quality", quality);
    if (onlyFav) p.set("fav", "1");
    if (epg) p.set("epg", "1");
    if (catchup) p.set("catchup", "1");
    if (hd) p.set("hd", "1");
    const qs = p.toString();
    const path = qs ? `/playlist.m3u?${qs}` : "/playlist.m3u";
    return API_BASE ? apiUrl(path) : `${location.origin}${path}`;
  }, [code, langs, cats, quality, onlyFav, epg, catchup, hd]);

  const copy = async () => { try { await navigator.clipboard.writeText(url); setCopied(true); setTimeout(() => setCopied(false), 1500); } catch {} };

  return (
    <div className="card">
      <div className="flex items-center gap-2"><IconList size={18} className="text-muted" /><h3>M3U playlist</h3></div>
      <p className="text-muted text-sm mt-1">
        Build a playlist link for external players (VLC, TiviMate, OTT Navigator). Pick filters below.
        DRM (Widevine) channels play in Kodi, TiviMate and OTT Navigator; VLC plays only the others.
      </p>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-5 mt-4">
        <div className="space-y-4">
          <div>
            <label className="text-sm text-muted">Access code {authEnabled ? "" : "(not required — auth is off)"}</label>
            {codes.length ? (
              <select className="input mt-1" value={code} onChange={(e) => setCode(e.target.value)}>
                {codes.map((c) => <option key={c.code} value={c.code}>{c.name} · {c.code}</option>)}
              </select>
            ) : (
              <p className="text-subtle text-sm mt-1">{authEnabled ? "Add a TV access code above first." : "No code needed."}</p>
            )}
          </div>
          <div>
            <label className="text-sm text-muted">Max quality</label>
            <select className="input mt-1" value={quality} onChange={(e) => setQuality(e.target.value)}>
              {QUALITIES.map((q) => <option key={q.v} value={q.v}>{q.label}</option>)}
            </select>
          </div>
          <div className="space-y-2 pt-1">
            <label className="flex items-center gap-2 text-sm cursor-pointer"><input type="checkbox" checked={onlyFav} onChange={(e) => setOnlyFav(e.target.checked)} /> Favourites only</label>
            <label className="flex items-center gap-2 text-sm cursor-pointer"><input type="checkbox" checked={epg} onChange={(e) => setEpg(e.target.checked)} /> Include EPG guide (<code>url-tvg</code>)</label>
            <label className="flex items-center gap-2 text-sm cursor-pointer"><input type="checkbox" checked={catchup} onChange={(e) => setCatchup(e.target.checked)} /> Enable catch-up (TiviMate)</label>
            <label className="flex items-center gap-2 text-sm cursor-pointer"><input type="checkbox" checked={hd} onChange={(e) => setHd(e.target.checked)} /> Full HD (Kodi, TiviMate, OTT Navigator; off for VLC)</label>
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between"><label className="text-sm text-muted">Languages{langs.size ? ` · ${langs.size}` : " · all"}</label></div>
          <div className="mt-1"><CheckList options={languages} selected={langs} onToggle={toggleLang} /></div>
        </div>
        <div>
          <div className="flex items-center justify-between"><label className="text-sm text-muted">Categories{cats.size ? ` · ${cats.size}` : " · all"}</label></div>
          <div className="mt-1"><CheckList options={categories} selected={cats} onToggle={toggleCat} /></div>
        </div>
      </div>

      <div className="mt-5">
        <label className="text-sm text-muted">Playlist URL · <span className="text-fg">{matchCount} channels</span></label>
        <div className="flex flex-wrap gap-2 mt-1">
          <input className="input font-mono text-xs flex-1 min-w-[200px]" readOnly value={url} onFocus={(e) => e.target.select()} />
          <button className="btn-secondary shrink-0" onClick={copy}>{copied ? <IconCheck className="text-success" /> : <IconCopy />} {copied ? "Copied" : "Copy"}</button>
          <a className="btn-primary shrink-0" href={url} download="jtv-playlist.m3u"><IconDownload /> Download</a>
        </div>
        <p className="text-subtle text-xs mt-2">Paste the URL into your player as a remote/URL playlist so it refreshes automatically, or use the downloaded <code>.m3u</code> file.</p>
      </div>
    </div>
  );
}

/* ── EPG source ────────────────────────────────────────────────────────── */
const EPG_REFRESH_OPTIONS = [1, 5, 15, 30, 60] as const;

function formatIntervalLabel(mins: number): string {
  return mins === 1 ? "1 minute" : `${mins} minutes`;
}

function EpgCard() {
  const [cfg, setCfg] = useState<{
    mode: "native" | "xmltv";
    url: string;
    refreshMinutes: number;
    status: string;
    lastSync: number;
    channels: number;
  } | null>(null);
  const [url, setUrl] = useState("");
  const [refreshMinutes, setRefreshMinutes] = useState(30);
  const [dirty, setDirty] = useState(false);
  const [msg, setMsg] = useState("");
  const load = (syncInput = false) =>
    api.epgConfig().then((c) => {
      setCfg(c);
      setRefreshMinutes(c.refreshMinutes || 30);
      if (syncInput || !dirty) setUrl(c.url);
    }).catch(() => {});
  useEffect(() => { load(true); }, []);
  useEffect(() => {
    if (!cfg || cfg.mode !== "xmltv") return;
    const ms = cfg.status === "downloading" || cfg.status === "parsing" ? 1500 : 30_000;
    const id = window.setInterval(() => { load(false); }, ms);
    return () => window.clearInterval(id);
  }, [cfg?.mode, cfg?.status, dirty]);

  const save = async (mode: "native" | "xmltv", nextRefresh = refreshMinutes) => {
    setMsg("");
    const trimmed = url.trim();
    if (trimmed && !/^https?:\/\//i.test(trimmed)) {
      setMsg("Enter a valid http:// or https:// XMLTV URL.");
      return;
    }
    try {
      await api.setEpgConfig(mode, trimmed, nextRefresh);
      setDirty(false);
      await load(true);
      setMsg(
        mode === "xmltv"
          ? `Saved — refreshes automatically every ${formatIntervalLabel(nextRefresh)}.`
          : "Saved."
      );
    } catch (e: any) {
      setMsg(e.message);
    }
  };
  const refresh = async () => {
    setMsg("Downloading…");
    try {
      const r = await api.refreshEpg();
      setMsg(`Loaded ${r.channels} channels.`);
      await load(false);
    } catch (e: any) {
      setMsg(e.message);
      await load(false);
    }
  };
  if (!cfg) return null;
  const activeMins = cfg.refreshMinutes || 30;
  const busy = cfg.status === "downloading" || cfg.status === "parsing";
  return (
    <div className="card">
      <h3>EPG source</h3>
      <p className="text-muted text-sm mt-1">
        Native = Jio’s per-channel guide. XMLTV = a downloaded guide file (.xml or .xml.gz) that refreshes automatically every {formatIntervalLabel(activeMins)}.
      </p>
      <div className="tabs mt-3">
        <button className={`tab ${cfg.mode === "native" ? "active" : ""}`} onClick={() => save("native")}>Native</button>
        <button className={`tab ${cfg.mode === "xmltv" ? "active" : ""}`} onClick={() => save("xmltv")}>XMLTV</button>
      </div>
      <label className="text-sm text-muted mt-3 block">XMLTV URL</label>
      <div className="flex flex-wrap gap-2 mt-1">
        <input
          className="input font-mono text-sm flex-1 min-w-[200px]"
          value={url}
          onChange={(e) => { setUrl(e.target.value); setDirty(true); }}
          onKeyDown={(e) => e.key === "Enter" && save(cfg.mode)}
          placeholder="https://…/epg.xml.gz"
        />
        <button className="btn-secondary shrink-0" onClick={() => save(cfg.mode)}>Save</button>
      </div>
      {cfg.mode === "xmltv" && (
        <div className="flex items-center gap-2.5 mt-3 flex-wrap">
          <button className="btn-secondary" disabled={busy} onClick={refresh}>
            {busy ? "Refreshing…" : "Refresh now"}
          </button>
          <select
            className="input !w-auto text-sm"
            aria-label="Auto-refresh interval"
            value={refreshMinutes}
            onChange={(e) => {
              const next = Number(e.target.value);
              setRefreshMinutes(next);
              void save(cfg.mode, next);
            }}
          >
            {EPG_REFRESH_OPTIONS.map((m) => (
              <option key={m} value={m}>Every {formatIntervalLabel(m)}</option>
            ))}
          </select>
          <span className="text-subtle text-xs">
            {cfg.status}{cfg.channels ? ` · ${cfg.channels} channels` : ""}{cfg.lastSync ? ` · ${new Date(cfg.lastSync).toLocaleString()}` : ""} · auto-refresh every {activeMins} min
          </span>
        </div>
      )}
      {msg && <p className="text-muted text-sm mt-2">{msg}</p>}
    </div>
  );
}

/* ── HTTPS ─────────────────────────────────────────────────────────────── */
/* ── appearance (this browser only) ────────────────────────────────────── */
const ACCENTS = [
  ["amber", "#f0a12e", "#b45309"],
  ["purple", "#b48cff", "#7c3aed"],
  ["blue", "#6ca8ff", "#2563eb"],
  ["green", "#5fcb86", "#15803d"],
  ["rose", "#ff7a90", "#e11d48"],
  ["teal", "#3cc8c0", "#0f766e"],
] as const;
const ACCENT_NAMES = new Set<string>(ACCENTS.map(([name]) => name));

function AppearanceCard() {
  const { theme, setTheme } = useTheme();
  const [accent, setAccent] = useState(() => {
    const cur = document.documentElement.getAttribute("data-accent") || "amber";
    return ACCENT_NAMES.has(cur) ? cur : "amber";
  });
  const pick = (a: string) => {
    document.documentElement.setAttribute("data-accent", a);
    try { localStorage.setItem("accent", a); } catch {}
    setAccent(a);
  };
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === "accent" && e.newValue && ACCENT_NAMES.has(e.newValue)) setAccent(e.newValue);
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);
  return (
    <div className="card">
      <h3>Appearance</h3>
      <p className="text-muted text-sm mt-1">Saved in this browser.</p>
      <div className="flex items-center gap-2 mt-4" role="radiogroup" aria-label="Accent colour">
        {ACCENTS.map(([name, darkHex, lightHex]) => (
          <button key={name} role="radio" aria-checked={accent === name} aria-label={name} title={name[0].toUpperCase() + name.slice(1)} onClick={() => pick(name)}
            className="w-9 h-9 rounded-full grid place-items-center border-2 transition-transform hover:scale-105"
            style={{ background: theme === "light" ? lightHex : darkHex, borderColor: accent === name ? "var(--foreground)" : "transparent" }}>
            {accent === name && <IconCheck size={16} className="text-accent-fg" />}
          </button>
        ))}
      </div>
      <div className="tabs mt-4" role="radiogroup" aria-label="Theme mode">
        <button
          type="button"
          role="radio"
          aria-checked={theme === "dark"}
          className={`tab ${theme === "dark" ? "active" : ""}`}
          onClick={() => setTheme("dark")}
        >
          <IconMoon size={15} /> Dark
        </button>
        <button
          type="button"
          role="radio"
          aria-checked={theme === "light"}
          className={`tab ${theme === "light" ? "active" : ""}`}
          onClick={() => setTheme("light")}
        >
          <IconSun size={15} /> Light
        </button>
      </div>
    </div>
  );
}

function HttpsCard() {
  const [info, setInfo] = useState<{ httpsPort: number; hasCert: boolean } | null>(null);
  const [msg, setMsg] = useState("");
  useEffect(() => { api.https().then(setInfo).catch(() => {}); }, []);
  const alreadyHttps = location.protocol === "https:" && (!info || info.httpsPort === 443);
  const url = alreadyHttps ? location.origin : (info ? `https://${location.hostname}:${info.httpsPort}` : "");
  return (
    <div className="card">
      <h3>HTTPS (for DRM channels)</h3>
      <p className="text-muted text-sm mt-1">
        {alreadyHttps
          ? "Already served over HTTPS — encrypted DRM channels can play directly in supported browsers."
          : "Encrypted DRM channels need a secure context in the browser. Open the HTTPS URL and accept the one-time “not private” warning (self-signed certificate)."}
      </p>
      {info && (
        <div className="flex flex-wrap items-center gap-2 mt-3">
          <input className="input font-mono text-sm flex-1 min-w-[200px]" readOnly value={url} onFocus={(e) => e.target.select()} />
          <a className="btn-secondary shrink-0" href={url} target="_blank" rel="noreferrer">Open</a>
        </div>
      )}
      {!alreadyHttps && (
        <button className="btn-ghost mt-3" onClick={() => api.regenerateHttps().then((r) => setMsg(r.note)).catch((e) => setMsg(e.message))}>Regenerate certificate</button>
      )}
      {msg && <p className="text-muted text-sm mt-2">{msg}</p>}
    </div>
  );
}

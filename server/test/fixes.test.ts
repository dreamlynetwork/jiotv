import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

test("assertSafeExternalUrl rejects local/private/metadata URLs and accepts public http(s)", async () => {
  const { assertSafeExternalUrl } = await import("../src/util/safeUrl");
  for (const bad of [
    "http://127.0.0.1/epg.xml",
    "http://localhost:8080/epg.xml",
    "http://169.254.169.254/latest/meta-data",
    "http://10.0.0.5/epg.xml",
    "http://192.168.1.10/epg.xml",
    "http://172.16.0.1/epg.xml",
    "http://[::1]/epg.xml",
    "http://service.internal/epg.xml",
    "ftp://example.com/epg.xml",
    "not-a-url",
  ]) {
    assert.throws(() => assertSafeExternalUrl(bad), `expected reject for ${bad}`);
  }
  const ok = assertSafeExternalUrl("https://example.com/epg.xml.gz");
  assert.equal(ok.hostname, "example.com");
});

test("db store persists credentials, favorites, codes, and stream modes across DATA_DIR reloads", async () => {
  const dirA = fs.mkdtempSync(path.join(os.tmpdir(), "jtv-store-a-"));
  const dirB = fs.mkdtempSync(path.join(os.tmpdir(), "jtv-store-b-"));
  const prevDir = process.env.DATA_DIR;
  try {
    process.env.DATA_DIR = dirA;
    const db = await import("../src/store/db");
    db.saveCredentials(
      {
        ssoToken: "tok",
        authToken: "auth",
        refreshToken: "ref",
        crmid: "c1",
        uniqueId: "u1",
        deviceId: "d1",
        userId: "usr1",
      },
      "9999999999",
      1000
    );
    db.addCode("Living Room", "TV1234", 1001);
    assert.equal(db.toggleFavorite("154"), true);
    db.saveStreamMode("154", "drm", 1002);

    const storeFile = path.join(dirA, "store.json");
    assert.equal(fs.existsSync(storeFile), true);
    const saved = JSON.parse(fs.readFileSync(storeFile, "utf8"));
    assert.equal(saved.credentials.ssoToken, "tok");
    assert.deepEqual(saved.favorites, ["154"]);
    assert.equal(saved.codes[0].code, "TV1234");
    assert.equal(saved.streamModes["154"], "drm");

    // Switching DATA_DIR forces ensureLoaded() to load dirB (empty), then switching back to dirA reloads from store.json.
    process.env.DATA_DIR = dirB;
    assert.equal(db.getStoredCredentials(), null);
    assert.deepEqual(db.getFavorites(), []);

    process.env.DATA_DIR = dirA;
    assert.equal(db.getStoredCredentials()?.ssoToken, "tok");
    assert.equal(db.hasCode("TV1234"), true);
    assert.deepEqual(db.getFavorites(), ["154"]);
    assert.equal(db.getStreamMode("154"), "drm");
  } finally {
    process.env.DATA_DIR = prevDir;
    fs.rmSync(dirA, { recursive: true, force: true });
    fs.rmSync(dirB, { recursive: true, force: true });
  }
});

test("rewriteManifest resolves relative MPD BaseURL cleanly without duplicating tags", async () => {
  const { rewriteManifest } = await import("../src/proxy/streamProxy");
  const mpdWithRel = `<MPD><BaseURL>dash/sub/</BaseURL><Period></Period></MPD>`;
  const outRel = rewriteManifest(mpdWithRel, "application/dash+xml", "https://cdn.example.com/live/master.mpd?x=1&y=2", "/api/proxy?u=");
  assert.ok(outRel);
  assert.equal((outRel.match(/<BaseURL>/g) ?? []).length, 1);
  assert.ok(outRel.includes("<BaseURL>https://cdn.example.com/live/dash/sub/</BaseURL>"));

  const mpdNoBase = `<MPD><Period></Period></MPD>`;
  const outNoBase = rewriteManifest(mpdNoBase, "application/dash+xml", "https://cdn.example.com/live/master.mpd", "/api/proxy?u=");
  assert.ok(outNoBase?.includes("<BaseURL>https://cdn.example.com/live/</BaseURL>"));

  const outSignedNoBase = rewriteManifest(
    mpdNoBase,
    "application/dash+xml",
    "https://d1.cloudfront.net/live/channel/master.mpd?Policy=a/b&Signature=c&Key-Pair-Id=K1",
    "/api/proxy?u="
  );
  assert.ok(outSignedNoBase?.includes("<BaseURL>https://d1.cloudfront.net/live/channel/</BaseURL>"));
});

test("fetchOffset maps EPG program title, description, poster URL, episode number, and rating", async () => {
  const realFetch = globalThis.fetch;
  globalThis.fetch = (async () =>
    new Response(
      JSON.stringify({
        epg: [
          {
            showname: "Evening News",
            description: "Daily headlines and analysis",
            startEpoch: 1700000000000,
            endEpoch: 1700003600000,
            episodePoster: "news_poster.jpg",
            episode_num: 42,
            pcr: "U",
          },
          {
            showname: "Late Feature",
            description: "Special documentary",
            startEpoch: 1700003600000,
            endEpoch: 1700007200000,
            showpic: "https://cdn.example.com/late.jpg",
          },
        ],
      }),
      { status: 200, headers: { "content-type": "application/json" } }
    )) as typeof fetch;
  try {
    const { fetchOffset } = await import("../src/jio/epg");
    const items = await fetchOffset("443", 0);
    assert.equal(items.length, 2);
    assert.equal(items[0].title, "Evening News");
    assert.equal(items[0].description, "Daily headlines and analysis");
    assert.equal(items[0].poster, "https://jiotv.catchup.cdn.jio.com/dare_images/shows/news_poster.jpg");
    assert.equal(items[0].episodeNum, 42);
    assert.equal(items[0].rating, "U");
    assert.equal(items[1].poster, "https://cdn.example.com/late.jpg");
  } finally {
    globalThis.fetch = realFetch;
  }
});

test("ensureXmltvFresh automatically fetches on initial load, URL change, and stale TTL", async () => {
  const realFetch = globalThis.fetch;
  let fetchCount = 0;
  let lastUrl = "";
  const now = Date.now();
  const fmtXmltv = (ms: number) => {
    const d = new Date(ms);
    const pad = (n: number) => String(n).padStart(2, "0");
    return `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}${pad(d.getUTCSeconds())} +0000`;
  };
  globalThis.fetch = (async (input: RequestInfo | URL) => {
    fetchCount++;
    lastUrl = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    const title = lastUrl.includes("guide2") ? "Guide Two Show" : "Guide One Show";
    const xml = `<?xml version="1.0" encoding="UTF-8"?><tv><programme start="${fmtXmltv(now - 60_000)}" stop="${fmtXmltv(now + 30 * 60_000)}" channel="443"><title>${title}</title><desc>Auto sync test</desc></programme></tv>`;
    return new Response(xml, { status: 200, headers: { "content-type": "application/xml" } });
  }) as typeof fetch;

  try {
    const { ensureXmltvFresh, getXmltvEpg, getXmltvRaw } = await import("../src/jio/xmltvEpg");
    await ensureXmltvFresh("https://epg.example.com/guide1.xml");
    assert.equal(fetchCount, 1);
    assert.equal(getXmltvEpg("443")[0]?.title, "Guide One Show");

    // Still fresh -> cached (no extra network call)
    await ensureXmltvFresh("https://epg.example.com/guide1.xml");
    assert.equal(fetchCount, 1);

    // URL changed -> automatically fetches the new XMLTV URL
    const raw = await getXmltvRaw("https://epg.example.com/guide2.xml");
    assert.equal(fetchCount, 2);
    assert.ok(raw.includes("Guide Two Show"));
    assert.equal(getXmltvEpg("443")[0]?.title, "Guide Two Show");

    // Stale window -> automatically refreshes again
    await ensureXmltvFresh("https://epg.example.com/guide2.xml", { maxAgeMs: 0 });
    assert.equal(fetchCount, 3);
  } finally {
    globalThis.fetch = realFetch;
  }
});

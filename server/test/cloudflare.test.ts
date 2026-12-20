import { test } from "node:test";
import assert from "node:assert/strict";
import { handlePagesRequest } from "../src/cloudflare/pagesHandler";

test("Cloudflare Pages standalone mode serves setup, status, channels, favorites cookie, EPG, play, and safe proxy", async () => {
  const realFetch = globalThis.fetch;
  const fixedNow = Date.now();
  globalThis.fetch = (async (input: RequestInfo | URL) => {
    const u = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    if (u.includes("getepg/get")) {
      return new Response(
        JSON.stringify({
          epg: [
            {
              showname: "Morning Show",
              description: "Daily morning magazine",
              startEpoch: fixedNow - 10 * 60_000,
              endEpoch: fixedNow + 20 * 60_000,
              episodePoster: "morning.jpg",
              episode_num: 12,
              pcr: "U",
            },
          ],
        }),
        { status: 200, headers: { "content-type": "application/json" } }
      );
    }
    if (u.endsWith(".m3u8")) {
      return new Response("#EXTM3U\n#EXTINF:6,\nseg1.ts\n", {
        status: 200,
        headers: { "content-type": "application/vnd.apple.mpegurl" },
      });
    }
    return new Response("", { status: 404 });
  }) as typeof fetch;

  try {
    const setupRes = await handlePagesRequest(new Request("https://jtv.pages.dev/api/setup/state"));
    assert.equal(setupRes.status, 200);
    const setup = (await setupRes.json()) as any;
    assert.equal(setup.needsSetup, false);
    assert.equal(setup.authEnabled, false);
    assert.equal(setup.standalone, true);

    const chRes = await handlePagesRequest(new Request("https://jtv.pages.dev/api/channels"));
    assert.equal(chRes.status, 200);
    const chData = (await chRes.json()) as { channels: Array<{ id: string; name: string; language: string }> };
    assert.ok(chData.channels.length >= 100);
    assert.ok(chData.channels.some((c) => c.id === "443" && c.language === "Malayalam"));

    const toggleRes = await handlePagesRequest(
      new Request("https://jtv.pages.dev/api/favorites/443/toggle", { method: "POST", body: "{}" })
    );
    assert.equal(toggleRes.status, 200);
    const toggleJson = (await toggleRes.json()) as any;
    assert.equal(toggleJson.favorited, true);
    const setCookie = toggleRes.headers.get("set-cookie") ?? "";
    assert.ok(setCookie.includes("jtv_favs="));
    const cookiePair = setCookie.split(";")[0];

    const favRes = await handlePagesRequest(
      new Request("https://jtv.pages.dev/api/favorites", { headers: { cookie: cookiePair } })
    );
    const favJson = (await favRes.json()) as { ids: string[] };
    assert.deepEqual(favJson.ids, ["443"]);

    const m3uRes = await handlePagesRequest(
      new Request("https://jtv.pages.dev/playlist.m3u?fav=1", { headers: { cookie: cookiePair } })
    );
    assert.equal(m3uRes.status, 200);
    const m3uText = await m3uRes.text();
    assert.ok(m3uText.includes("#EXTM3U"));
    assert.ok(m3uText.includes("Asianet HD"));
    assert.ok(m3uText.includes("https://jtv.pages.dev/live/443."));

    const playRes = await handlePagesRequest(new Request("https://jtv.pages.dev/api/play/443"));
    assert.equal(playRes.status, 200);
    const playJson = (await playRes.json()) as any;
    assert.equal(playJson.channelId, "443");
    assert.equal(playJson.entitled, true);
    assert.ok(playJson.manifestUrl);

    const epgRes = await handlePagesRequest(new Request("https://jtv.pages.dev/api/epg/443"));
    assert.equal(epgRes.status, 200);
    const epgJson = (await epgRes.json()) as { programs: any[] };
    assert.equal(epgJson.programs.length, 1);
    assert.equal(epgJson.programs[0].poster, "https://jiotv.catchup.cdn.jio.com/dare_images/shows/morning.jpg");

    const badProxy = await handlePagesRequest(
      new Request("https://jtv.pages.dev/api/proxy?cid=443&u=https://127.0.0.1/secret")
    );
    assert.equal(badProxy.status, 502);
  } finally {
    globalThis.fetch = realFetch;
  }
});

test("Cloudflare Pages forwards requests to BACKEND_URL when configured", async () => {
  const realFetch = globalThis.fetch;
  let capturedUrl = "";
  let capturedMethod = "";
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    capturedUrl = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    capturedMethod = init?.method ?? "GET";
    return new Response(JSON.stringify({ ok: true, upstream: true }), {
      status: 200,
      headers: { "content-type": "application/json" },
    });
  }) as typeof fetch;

  try {
    const res = await handlePagesRequest(
      new Request("https://jtv.pages.dev/api/channels?q=test", { method: "GET" }),
      { BACKEND_URL: "https://origin.example.com/" }
    );
    assert.equal(res.status, 200);
    assert.equal(capturedUrl, "https://origin.example.com/api/channels?q=test");
    assert.equal(capturedMethod, "GET");
    const json = (await res.json()) as any;
    assert.equal(json.upstream, true);
  } finally {
    globalThis.fetch = realFetch;
  }
});

test("Cloudflare Pages XMLTV config saves cookie, syncs programmes, and serves /epg.xml", async () => {
  const realFetch = globalThis.fetch;
  const now = Date.now();
  const fmtXmltv = (ms: number) => {
    const d = new Date(ms);
    const pad = (n: number) => String(n).padStart(2, "0");
    return `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}${pad(d.getUTCSeconds())} +0000`;
  };
  globalThis.fetch = (async () => {
    const xml = `<?xml version="1.0" encoding="UTF-8"?><tv><programme start="${fmtXmltv(now - 60_000)}" stop="${fmtXmltv(now + 30 * 60_000)}" channel="443"><title>Pages XMLTV Live</title><desc>Cloudflare XMLTV</desc></programme></tv>`;
    return new Response(xml, { status: 200, headers: { "content-type": "application/xml" } });
  }) as typeof fetch;

  try {
    const postRes = await handlePagesRequest(
      new Request("https://jtv.pages.dev/api/admin/epg", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ mode: "xmltv", url: "https://epg.example.com/cf.xml" }),
      })
    );
    assert.equal(postRes.status, 200);
    const postJson = (await postRes.json()) as any;
    assert.equal(postJson.mode, "xmltv");
    assert.equal(postJson.status, "ok");
    assert.equal(postJson.channels, 1);

    const setCookie = postRes.headers.get("set-cookie") ?? "";
    assert.ok(setCookie.includes("jtv_epg_cfg="));
    const cookiePair = setCookie.split(";")[0];

    const epgRes = await handlePagesRequest(
      new Request("https://jtv.pages.dev/api/epg/443", { headers: { cookie: cookiePair } })
    );
    const epgJson = (await epgRes.json()) as { programs: Array<{ title: string }> };
    assert.equal(epgJson.programs[0]?.title, "Pages XMLTV Live");

    const xmlRes = await handlePagesRequest(
      new Request("https://jtv.pages.dev/epg.xml", { headers: { cookie: cookiePair } })
    );
    assert.equal(xmlRes.status, 200);
    assert.ok((await xmlRes.text()).includes("Pages XMLTV Live"));
  } finally {
    globalThis.fetch = realFetch;
  }
});

test("Cloudflare Pages proxy preserves percent-encoded CloudFront URLs and flags geo-blocked 403s", async () => {
  const realFetch = globalThis.fetch;
  let capturedUpstream = "";
  globalThis.fetch = (async (input: RequestInfo | URL) => {
    const u = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    if (u.includes("d1iwj24qiokrul.cloudfront.net")) {
      capturedUpstream = u;
      return new Response(
        "<HTML><BODY>The Amazon CloudFront distribution is configured to block access from your country.</BODY></HTML>",
        { status: 403, headers: { "content-type": "text/html" } }
      );
    }
    return new Response("", { status: 404 });
  }) as typeof fetch;

  try {
    const signedUrl = "https://d1iwj24qiokrul.cloudfront.net/live/media/9XM/hls_fta/9XM.m3u8?Signature=abc%2Bdef%3D";
    const res = await handlePagesRequest(
      new Request(`https://jtv.pages.dev/api/proxy?cid=443&u=${encodeURIComponent(signedUrl)}`)
    );
    assert.equal(res.status, 403);
    assert.equal(res.headers.get("x-geo-blocked"), "1");
    assert.equal(capturedUpstream, signedUrl);
    assert.ok((await res.text()).includes("geo-blocked"));
  } finally {
    globalThis.fetch = realFetch;
  }
});

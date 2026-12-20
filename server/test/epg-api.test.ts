import { test } from "node:test";
import assert from "node:assert/strict";
import { handlePagesRequest } from "../src/cloudflare/pagesHandler";
import {
  dateKeyToDayOffset,
  filterProgramsByDate,
  getTodayDateKey,
  isValidDateKey,
  pickCurrentAndNext,
} from "../src/jio/epgHelpers";

test("epgHelpers validates dates, computes daily IST offsets, filters by date, and picks now/next", () => {
  assert.equal(isValidDateKey("2026-12-20"), true);
  assert.equal(isValidDateKey("2026-02-28"), true);
  assert.equal(isValidDateKey("2026-02-31"), false);
  assert.equal(isValidDateKey("20-12-2026"), false);
  assert.equal(isValidDateKey("bad"), false);

  // 2026-12-19 20:00 UTC === 2026-12-20 01:30 IST
  const istTomorrowMs = Date.UTC(2026, 11, 19, 20, 0, 0);
  assert.equal(getTodayDateKey(istTomorrowMs), "2026-12-20");
  assert.equal(dateKeyToDayOffset("2026-12-21", istTomorrowMs), 1);
  assert.equal(dateKeyToDayOffset("2026-12-19", istTomorrowMs), -1);
  assert.equal(dateKeyToDayOffset("2026-12-20", istTomorrowMs), 0);

  const day1Start = Date.UTC(2026, 11, 19, 19, 0, 0); // 2026-12-20 00:30 IST
  const day1Next = Date.UTC(2026, 11, 19, 20, 0, 0);  // 2026-12-20 01:30 IST
  const day2Start = Date.UTC(2026, 11, 20, 19, 0, 0); // 2026-12-21 00:30 IST
  const shows = [
    { title: "Show A", startMs: day1Start, stopMs: day1Next },
    { title: "Show B", startMs: day1Next, stopMs: day1Next + 3600_000 },
    { title: "Show C", startMs: day2Start, stopMs: day2Start + 3600_000 },
  ];

  assert.deepEqual(filterProgramsByDate(shows, "2026-12-20").map((s) => s.title), ["Show A", "Show B"]);
  assert.deepEqual(filterProgramsByDate(shows, "2026-12-21").map((s) => s.title), ["Show C"]);

  const picked = pickCurrentAndNext(shows, day1Start + 10 * 60_000);
  assert.equal(picked.current?.title, "Show A");
  assert.equal(picked.next?.title, "Show B");
});

test("EPG API endpoints serve /api/health, /api/epg/channels, /api/epg/162/now, /api/epg/162/next, and ?date= filtering", async () => {
  const realFetch = globalThis.fetch;
  const now = Date.now();
  const today = getTodayDateKey(now);
  const tomorrow = getTodayDateKey(now + 24 * 3600_000);

  globalThis.fetch = (async (input: RequestInfo | URL) => {
    const u = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    if (u.includes("dictionary/dictionary")) {
      return new Response(
        JSON.stringify({ channelCategoryMapping: { "5": "Entertainment", "8": "Sports" } }),
        { status: 200, headers: { "content-type": "application/json" } }
      );
    }
    if (u.includes("jiotv.data.cdn.jio.com/apis/v3.0/getMobileChannelList/get/")) {
      return new Response(
        JSON.stringify({
          result: [
            {
              channel_id: 9991,
              channel_name: "Jio Test HD",
              logoUrl: "Jio_Test_HD.png",
              channelCategoryId: 5,
              channelLanguageId: 1,
              isDrm: false,
              isCatchupAvailable: true,
            },
          ],
        }),
        { status: 200, headers: { "content-type": "application/json" } }
      );
    }
    if (u.includes("getepg/get")) {
      return new Response(
        JSON.stringify({
          epg: [
            {
              showname: "Live Now Show",
              description: "Currently airing",
              startEpoch: now - 15 * 60_000,
              endEpoch: now + 15 * 60_000,
            },
            {
              showname: "Up Next Show",
              description: "Coming up next",
              startEpoch: now + 15 * 60_000,
              endEpoch: now + 45 * 60_000,
            },
            {
              showname: "Tomorrow Show",
              description: "Tomorrow broadcast",
              startEpoch: now + 24 * 3600_000,
              endEpoch: now + 25 * 3600_000,
            },
          ],
        }),
        { status: 200, headers: { "content-type": "application/json" } }
      );
    }
    return new Response("", { status: 404 });
  }) as typeof fetch;

  try {
    const healthRes = await handlePagesRequest(new Request("https://jtv.pages.dev/api/health"));
    assert.equal(healthRes.status, 200);
    const health = (await healthRes.json()) as any;
    assert.equal(health.ok, true);
    assert.equal(health.status, "ok");
    assert.equal(health.date, today);

    const allChRes = await handlePagesRequest(new Request("https://jtv.pages.dev/api/channels"));
    assert.equal(allChRes.status, 200);
    const allChJson = (await allChRes.json()) as any;
    const jioTest = allChJson.channels.find((c: any) => c.id === "9991");
    assert.ok(jioTest, "Expected JioTV v3.0 channel in /api/channels");
    assert.equal(jioTest.name, "Jio Test HD");
    assert.equal(jioTest.group, "Entertainment");
    assert.equal(jioTest.language, "Hindi");
    assert.equal(jioTest.logoUrl, "https://jiotvimages.cdn.jio.com/dare_images/images/Jio_Test_HD.png");

    const chRes = await handlePagesRequest(new Request("https://jtv.pages.dev/api/epg/channels"));
    assert.equal(chRes.status, 200);
    const chJson = (await chRes.json()) as any;
    assert.equal(chJson.date, today);
    assert.ok(chJson.count >= 100);
    assert.ok(Array.isArray(chJson.channels));
    assert.ok(chJson.channels.some((c: any) => c.id === "9991"), "Expected JioTV v3.0 channel in /api/epg/channels");

    const nowRes = await handlePagesRequest(new Request("https://jtv.pages.dev/api/epg/162/now"));
    assert.equal(nowRes.status, 200);
    const nowJson = (await nowRes.json()) as any;
    assert.equal(nowJson.channelId, "162");
    assert.equal(nowJson.current?.title, "Live Now Show");
    assert.equal(nowJson.program?.title, "Live Now Show");

    const nextRes = await handlePagesRequest(new Request("https://jtv.pages.dev/api/epg/162/next"));
    assert.equal(nextRes.status, 200);
    const nextJson = (await nextRes.json()) as any;
    assert.equal(nextJson.channelId, "162");
    assert.equal(nextJson.next?.title, "Up Next Show");
    assert.equal(nextJson.program?.title, "Up Next Show");

    const dayAfter = getTodayDateKey(now + 2 * 24 * 3600_000);
    const dateRes = await handlePagesRequest(new Request(`https://jtv.pages.dev/api/epg/162?date=${tomorrow}`));
    assert.equal(dateRes.status, 200);
    const dateJson = (await dateRes.json()) as any;
    assert.equal(dateJson.date, tomorrow);
    assert.ok(dateJson.programs.some((p: any) => p.title === "Tomorrow Show"));
    const dayAfterRes = await handlePagesRequest(new Request(`https://jtv.pages.dev/api/epg/162?date=${dayAfter}`));
    assert.equal(dayAfterRes.status, 200);
    const dayAfterJson = (await dayAfterRes.json()) as any;
    assert.ok(!dayAfterJson.programs.some((p: any) => p.title === "Live Now Show"));

    const badDateRes = await handlePagesRequest(new Request("https://jtv.pages.dev/api/epg/162?date=2026-02-31"));
    assert.equal(badDateRes.status, 400);
  } finally {
    globalThis.fetch = realFetch;
  }
});

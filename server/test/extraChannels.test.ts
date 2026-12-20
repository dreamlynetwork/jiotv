import assert from "node:assert/strict";
import test from "node:test";
import {
  initExtraChannels,
  getExtraChannels,
  isExtraChannel,
  getExtraChannelSync,
  isTokenExpired,
} from "../src/jio/extraChannels";
import { getChannels } from "../src/jio/channels";

test("extra channels initialization and lookup", async () => {
  initExtraChannels();
  const channels = await getExtraChannels();
  assert.ok(channels.length > 20, "Should have more than 20 extra channels loaded");

  // Verify Sony Ten 1 HD
  assert.equal(isExtraChannel("162"), true);
  const sony162 = getExtraChannelSync("162");
  assert.ok(sony162);
  assert.equal(sony162.channelNumber, 162);
  assert.equal(sony162.group, "Sports");
  assert.ok(sony162.streamUrl.includes(".m3u8"));

  // Verify Zee TV HD
  assert.equal(isExtraChannel("167"), true);
  const zee167 = getExtraChannelSync("167");
  assert.ok(zee167);
  assert.equal(zee167.channelNumber, 167);
  assert.equal(zee167.isMpd, true);

  // Verify Star Sports 1 HD
  assert.equal(isExtraChannel("1106"), true);
  const star1106 = getExtraChannelSync("1106");
  assert.ok(star1106);
  assert.equal(star1106.channelNumber, 1106);
  assert.equal(star1106.group, "Sports");

  // Verify SET HD
  assert.equal(isExtraChannel("291"), true);
  const set291 = getExtraChannelSync("291");
  assert.ok(set291);
  assert.equal(set291.channelNumber, 291);
  assert.equal(set291.group, "Entertainment");

  // Verify Malayalam, Telugu & Tamil regional channels
  assert.equal(isExtraChannel("443"), true);
  const asianet443 = getExtraChannelSync("443");
  assert.ok(asianet443);
  assert.equal(asianet443.language, "Malayalam");
  assert.equal(asianet443.isMpd, false);
  assert.equal(asianet443.referer, "");

  assert.equal(isExtraChannel("1973"), true);
  const etv1973 = getExtraChannelSync("1973");
  assert.ok(etv1973);
  assert.equal(etv1973.language, "Telugu");
  assert.equal(etv1973.isMpd, false);
  assert.equal(etv1973.referer, "");

  assert.equal(isExtraChannel("8101"), true);
  const vijay8101 = getExtraChannelSync("8101");
  assert.ok(vijay8101);
  assert.equal(vijay8101.language, "Tamil");
  assert.equal(vijay8101.isMpd, false);
  assert.equal(vijay8101.referer, "");

  assert.equal(isExtraChannel("8110"), true);
  const puthiya8110 = getExtraChannelSync("8110");
  assert.ok(puthiya8110);
  assert.equal(puthiya8110.language, "Tamil");

  const tamilCount = channels.filter((c) => c.language === "Tamil").length;
  assert.ok(tamilCount >= 56, `Expected at least 56 Tamil channels, got ${tamilCount}`);

  for (const ch of channels.filter(
    (c) => c.channelNumber < 20000 && (c.language === "Malayalam" || c.language === "Telugu" || c.language === "Tamil")
  )) {
    assert.ok(ch.logoUrl.startsWith("https://"), `${ch.name} should have an HTTPS logoUrl`);
  }

  // Verify corrected Malayalam & Colors Tamil HD JioTV channelIds
  const expectedIds: Record<string, string> = {
    "731": "Kairali We",
    "844": "Mazhavil Manorama HD",
    "429": "Colors Tamil HD",
    "459": "Asianet Movies",
    "786": "Kappa TV",
    "634": "Flowers TV",
    "465": "Jaihind TV",
    "648": "Mazhavil Manorama",
    "662": "Manorama News",
    "780": "Mathrubhumi News",
    "180": "Asianet News",
    "710": "Kairali TV",
    "725": "Kairali News",
    "1250": "24 News",
    "965": "News18 Kerala",
    "910": "Media One",
    "1408": "Reporter TV",
    "810": "Janam TV",
    "3184": "News Malayalam 24x7",
    "1666": "Safari TV",
    "1429": "Kite Victers",
    "739": "Raj Musix Malayalam",
    "650": "Raj News Malayalam",
    "2004": "Shekinah TV",
    "606": "Shalom TV",
    "1643": "Harvest TV",
    "563": "Kaumudy TV",
    "3567": "Big TV 24x7",
  };
  for (const [id, name] of Object.entries(expectedIds)) {
    const ch = getExtraChannelSync(id);
    assert.ok(ch, `Expected channel id ${id} (${name}) to exist`);
    assert.equal(ch.name, name);
  }
});

test("parseM3u maps Globeon Television and channel aliases to exact JioTV channelIds", async () => {
  const { parseM3u } = await import("../src/jio/extraCatalog");
  const sample = `#EXTM3U
#EXTINF:-1 tvg-name="Globeon Television" group-title="Entertainment" tvg-language="Malayalam",Globeon Television
https://example.com/globeon.m3u8
#EXTINF:-1 tvg-name="Kairali WE TV" group-title="Movies" tvg-language="Malayalam",Kairali WE TV
https://example.com/kairaliwe.m3u8
#EXTINF:-1 tvg-name="Twenty Four News" group-title="News" tvg-language="Malayalam",Twenty Four News
https://example.com/24news.m3u8
#EXTINF:-1 tvg-name="Media One TV" group-title="News" tvg-language="Malayalam",Media One TV
https://example.com/mediaone.m3u8
#EXTINF:-1 tvg-name="Raj Music Malayalam" group-title="Music" tvg-language="Malayalam",Raj Music Malayalam
https://example.com/rajmusic.m3u8
#EXTINF:-1 tvg-name="Shalom" group-title="Religious" tvg-language="Malayalam",Shalom
https://example.com/shalom.m3u8`;
  const parsed = parseM3u(sample);
  const byName = new Map(parsed.map((c) => [c.name, c.channelNumber]));
  assert.equal(byName.get("Globeon Television"), 3565);
  assert.equal(byName.get("Kairali WE TV"), 731);
  assert.equal(byName.get("Twenty Four News"), 1250);
  assert.equal(byName.get("Media One TV"), 910);
  assert.equal(byName.get("Raj Music Malayalam"), 739);
  assert.equal(byName.get("Shalom"), 606);
});

test("buildExtraChannelMap normalizes & names and replaces expired tokens with fresh Rexz.m3u streams", async () => {
  const { buildExtraChannelMap, parseM3u } = await import("../src/jio/extraCatalog");
  const expiredZee = `#EXTM3U
#EXTINF:-1 tvg-name="Zee TV HD" group-title="Entertainment",Zee TV HD
#EXTVLCOPT:http-cookie=__hdnea__=st=1000~exp=1500~acl=/bpk-tv/ZEE_TV_HD/*
https://jiotvpllive.cdn.jio.com/bpk-tv/ZeeTVHD_BTS/WDVLive/index.mpd`;
  const rexz = `#EXTM3U
#EXTINF:-1 tvg-name="&Pictures HD" group-title="Movies",&Pictures HD
#KODIPROP:inputstream.adaptive.license_type=org.w3.clearkey
#KODIPROP:inputstream.adaptive.license_key=2fda05d7732d4be296cd104ab973cd40:6a944e46d34eff7ab5755c538d7613c4
https://d1iwj24qiokrul.cloudfront.net/live/media/And_Pictures_HD/dash/And_Pictures_HD.mpd
#EXTINF:-1 tvg-name="&Tv HD" group-title="Entertainment",&Tv HD
#KODIPROP:inputstream.adaptive.license_type=org.w3.clearkey
#KODIPROP:inputstream.adaptive.license_key=0889499200b24cb684c382404a3c0a3d:025a2e95206bd1558f1e0df01c8be588
https://d1iwj24qiokrul.cloudfront.net/live/media/And_Tv_HD/dash/And_Tv_HD.mpd
#EXTINF:-1 tvg-name="Zee TV HD" group-title="Entertainment",Zee TV HD
#KODIPROP:inputstream.adaptive.license_type=org.w3.clearkey
#KODIPROP:inputstream.adaptive.license_key=11111111111111111111111111111111:22222222222222222222222222222222
https://d1iwj24qiokrul.cloudfront.net/live/media/ZEE_TV_HD/dash/ZEE_TV_HD.mpd
#EXTINF:-1 tvg-name="Zee Punjab Haryana Himachal" group-title="News",Zee Punjab Haryana Himachal
https://d1iwj24qiokrul.cloudfront.net/live/media/ZEE_PUNJABI_HARYANA/dash/index.mpd
#EXTINF:-1 tvg-name="Zee Sarthak" group-title="Entertainment",Zee Sarthak
https://d1iwj24qiokrul.cloudfront.net/live/media/Zee_Sarthak/dash/Zee_Sarthak.mpd
#EXTINF:-1 tvg-name="Zee Bangla Sonar" group-title="Entertainment",Zee Bangla Sonar
https://d1iwj24qiokrul.cloudfront.net/live/media/Zee_Bangla_Cinema/dash/Zee_Bangla_Cinema.mpd`;

  const parsed = parseM3u(rexz);
  const byId = new Map(parsed.map((c) => [c.id, c]));
  assert.equal(byId.get("185")?.name, "And Pictures HD");
  assert.equal(byId.get("472")?.name, "And TV HD");
  assert.equal(byId.get("654")?.name, "Zee Punjab Haryana HP");
  assert.equal(byId.get("722")?.name, "Zee Sarthak");
  assert.equal(byId.get("3476")?.name, "Zee Bangla Sonar");

  // Even when the expired playlist comes first, the non-expired Rexz stream wins
  const map = buildExtraChannelMap([expiredZee, rexz]);
  assert.equal(map.get("167")?.streamUrl, "https://d1iwj24qiokrul.cloudfront.net/live/media/ZEE_TV_HD/dash/ZEE_TV_HD.mpd");
  assert.equal(map.get("167")?.licenseKey, "11111111111111111111111111111111:22222222222222222222222222222222");
});

test("isTokenExpired logic", () => {
  const expiredUrl = "https://example.com/index.mpd?__hdnea__=st=1000~exp=1500~acl=/*";
  assert.equal(isTokenExpired(expiredUrl), true);

  const futureEpoch = Math.floor(Date.now() / 1000) + 10000;
  const freshUrl = `https://example.com/index.mpd?__hdnea__=st=1000~exp=${futureEpoch}~acl=/*`;
  assert.equal(isTokenExpired(freshUrl), false);

  assert.equal(isTokenExpired("https://example.com/plain.m3u8"), false);
});

test("Tamil Local TV playlists map into isolated 20001+ Tamil channels grouped by provider and pass safe upstream checks", async () => {
  const { buildExtraChannelMap, TAMIL_LOCAL_PLAYLISTS } = await import("../src/jio/extraCatalog");
  const { isJioUpstream, isJioHost } = await import("../src/proxy/manifestUtils");

  assert.deepEqual(
    TAMIL_LOCAL_PLAYLISTS.map((p) => p.group),
    ["Ashoka Digital TV", "Madurai IP TV", "Jayam OTT", "Joshua OTT", "Vinayaga OTT"]
  );

  const vinayagaSample = `#EXTM3U
#EXTINF:-1 tvg-id="1" tvg-name="Info",Info
http://112.133.198.71:1935/srivinayagatv/hd/playlist.m3u8
#EXTINF:-1 tvg-id="2" tvg-name="SRI VINAYAGA TV",SRI VINAYAGA TV
http://112.133.198.71:1935/srivinayagatv/hd/playlist.m3u8
#EXTINF:-1 tvg-id="3" tvg-name="SRI VINAYAGA MUSIC",SRI VINAYAGA MUSIC
http://112.133.198.71:1935/srivinayagatv/music/playlist.m3u8`;

  const jayamSample = `#EXTM3U
#EXTINF:-1 tvg-id="1" tvg-name="ஜெயம் டி.வி",ஜெயம் டி.வி
https://jayamtv-ott.tamilstream.in/live/index.m3u8`;

  const map = buildExtraChannelMap([], [
    { text: vinayagaSample, group: "Vinayaga OTT", language: "Tamil" },
    { text: jayamSample, group: "Jayam OTT", language: "Tamil" },
  ]);

  const v1 = map.get("20001");
  const v2 = map.get("20002");
  const j1 = map.get("20003");
  assert.equal(v1?.name, "SRI VINAYAGA TV");
  assert.equal(v1?.group, "Vinayaga OTT");
  assert.equal(v1?.language, "Tamil");
  assert.equal(v2?.name, "SRI VINAYAGA MUSIC");
  assert.equal(j1?.name, "ஜெயம் டி.வி");
  assert.equal(j1?.group, "Jayam OTT");
  assert.equal(j1?.language, "Tamil");

  assert.equal(isJioUpstream("http://112.133.198.71:1935/srivinayagatv/hd/playlist.m3u8"), true);
  assert.equal(isJioUpstream("https://jayamtv-ott.tamilstream.in/live/index.m3u8"), true);
  assert.equal(isJioUpstream("https://srv-i.maduraiiptv.in/live/righttv-hd/index.m3u8"), true);
  assert.equal(isJioUpstream("https://livetv.ashokadigital.net/live/index.m3u8"), true);
  assert.equal(isJioUpstream("https://stream.onecloudlive.in/test/index.m3u8"), true);
  assert.equal(isJioUpstream("http://127.0.0.1/internal.m3u8"), false);
  assert.equal(isJioUpstream("http://169.254.169.254/latest/meta-data"), false);
  assert.equal(isJioUpstream("https://untrusted-example.invalid/live.m3u8"), false);
  assert.equal(isJioHost("https://jayamtv-ott.tamilstream.in/live/index.m3u8"), false);
});

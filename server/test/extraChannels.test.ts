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

  for (const ch of channels.filter((c) => c.language === "Malayalam" || c.language === "Telugu" || c.language === "Tamil")) {
    assert.ok(ch.logoUrl.startsWith("https://"), `${ch.name} should have an HTTPS logoUrl`);
  }
});

test("isTokenExpired logic", () => {
  const expiredUrl = "https://example.com/index.mpd?__hdnea__=st=1000~exp=1500~acl=/*";
  assert.equal(isTokenExpired(expiredUrl), true);

  const futureEpoch = Math.floor(Date.now() / 1000) + 10000;
  const freshUrl = `https://example.com/index.mpd?__hdnea__=st=1000~exp=${futureEpoch}~acl=/*`;
  assert.equal(isTokenExpired(freshUrl), false);

  assert.equal(isTokenExpired("https://example.com/plain.m3u8"), false);
});

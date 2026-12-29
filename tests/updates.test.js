import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync, rmSync } from "node:fs";
import { dirname } from "node:path";
import { test } from "node:test";
import { FOLDER } from "../tools/folder.js";

const { Updates, newer } = await import(`../${FOLDER}/bin/updates.js`), { aboutUpdates } = await import(`../${FOLDER}/bin/settings.js`);
const URL = "https://github.com/some/repo", DAY = 24 * 3600e3, DATA = Buffer.from("a new plugin"), DIGEST = `sha256:${createHash("sha256").update(DATA).digest("hex")}`;
// Plays GitHub. change(release, asset) may spoil the answer
function github({ version = "1.2.0", change = () => {}, data = DATA, status = 200 } = {}) {
  const asked = [], opened = [], asset = { name: "x.streamDeckPlugin", size: DATA.length, digest: DIGEST, browser_download_url: `${URL}/releases/download/v${version}/x.streamDeckPlugin` }, release = { tag_name: `v${version}`, body: "- Things\n<!-- en: Now with bells. -->\n<!-- de: Jetzt mit Glocken. -->", assets: [asset] };
  change(release, asset);
  const fetch = async (url) => { asked.push(url); return url.startsWith("https://api.github.com/") ? { ok: status === 200, status, json: async () => structuredClone(release) } : { ok: true, status: 200, arrayBuffer: async () => data }; };
  return { asked, opened, make: (more = {}) => new Updates({ url: URL, version: "1.1.0.0", fetch, open: (file) => opened.push(file), ...more }) };
}

test("versions compare by number, not by letter", () => {
  for (const [a, b, result] of [["0.10.0", "0.9.0.0", true], ["0.3.0", "0.3.0.0", false], ["1.0", "0.9.9", true], ["0.2.9", "0.3.0.0", false], ["0.3.0.1", "0.3.0", true], ["x", "0.0.1", false]]) assert.equal(newer(a, b), result, `${a} ${b}`);
});
test("by itself it looks once a day at most, also if that fails, and always when asked", async () => {
  for (const status of [200, 500]) {
    const hub = github({ status }), one = hub.make(), now = 5e12;
    for (const [at, count] of [[now, 1], [now + 1000, 1], [now + DAY - 1, 1], [now + DAY, 2]]) { await one.look({ now: at }); assert.equal(hub.asked.length, count); }
    await one.look({ asked: true, now: now + DAY + 5 });
    assert.equal(hub.asked.length, 3);
    assert.equal(one.step, status === 200 ? null : "failed");
    const again = hub.make({ saved: JSON.parse(JSON.stringify(one)) });
    await again.look({ now: now + DAY + 10 });
    assert.equal(hub.asked.length, 3, "forgets it after a restart");
    assert.equal(again.ready, status === 200);
  }
});
test("installing: downloads, checks and opens the file, nothing else", async () => {
  const hub = github(), one = hub.make();
  await one.look({ asked: true });
  assert.deepEqual([one.ready, one.latest.version, hub.opened.length], [true, "1.2.0", 0]);
  await one.install();
  assert.equal(one.step, "opened");
  assert.ok(hub.opened.length === 1 && hub.opened[0].endsWith(".streamDeckPlugin"));
  assert.deepEqual(readFileSync(hub.opened[0]), DATA);
  rmSync(dirname(hub.opened[0]), { recursive: true });
});
test("whatever looks wrong is never opened", async () => {
  const cases = {
    "damaged on the way": { data: Buffer.from("a new plugiN") }, "too short": { data: DATA.subarray(1) }, "from elsewhere": { change: (_, asset) => (asset.browser_download_url = "https://example.com/x.streamDeckPlugin") },
    "from another repository": { change: (_, asset) => (asset.browser_download_url = "https://github.com/some/other/releases/download/v1/x.streamDeckPlugin") }, "without a checksum": { change: (_, asset) => delete asset.digest }, "too large": { change: (_, asset) => (asset.size = 1e9) },
  };
  for (const [name, options] of Object.entries(cases)) {
    const hub = github(options), one = hub.make();
    await one.look({ asked: true });
    await one.install();
    assert.deepEqual([one.step, hub.opened.length], ["broken", 0], name);
  }
  for (const change of [(release) => (release.tag_name = "../../x"), (release) => (release.assets = []), (release) => (release.assets = undefined)]) { const hub = github({ change }), one = hub.make(); await one.look({ asked: true }); assert.deepEqual([one.step, one.ready], ["failed", false]); await one.install(); assert.equal(hub.opened.length, 0); }
});
test("nothing to install: the same or an older version, or no repository", async () => {
  for (const version of ["1.1.0", "1.0.9"]) { const hub = github({ version }), one = hub.make(); await one.look({ asked: true }); await one.install(); assert.deepEqual([one.ready, hub.opened.length], [false, 0]); }
  for (const url of [undefined, "https://example.com/a/b", "http://github.com/a/b"]) { const hub = github(), one = hub.make({ url }); await one.look({ asked: true }); await one.install(); assert.equal(hub.asked.length, 0); }
  for (const saved of [null, 5, {}, { at: "x", latest: 3 }, { latest: { version: "9.9.9" } }]) { const hub = github({ version: "1.1.0" }), one = hub.make({ saved }); await one.install(); assert.equal(hub.opened.length, 0, "trusts what was stored"); }
});
test("two clicks download only once", async () => {
  const hub = github(), one = hub.make();
  await one.look({ asked: true });
  await Promise.all([one.install(), one.install(), one.look({ asked: true })]);
  assert.equal(hub.opened.length, 1);
  rmSync(dirname(hub.opened[0]), { recursive: true });
});
test("the settings page says what is going on, in both languages", async () => {
  const one = github().make();
  assert.deepEqual(aboutUpdates(one, "en"), { banner: null, hint: "Version 1.1.0" });
  await one.look({ asked: true });
  const { banner } = aboutUpdates(one, "de");
  assert.equal(banner.text, "Version 1.2.0 ist da.\nJetzt mit Glocken.");
  assert.deepEqual(banner.buttons.map(([id]) => id), ["install", "page"]);
  assert.match(aboutUpdates(one, "en").banner.text, /bells/);
  for (const step of ["loading", "opened", "broken"]) { one.step = step; assert.equal(aboutUpdates(one, "en").banner.text.split("\n").length, 3, step); }
  const same = github({ version: "1.1.0" }).make();
  await same.look({ asked: true });
  assert.deepEqual(aboutUpdates(same, "de"), { banner: null, hint: "Version 1.1.0 ist die neueste." });
});

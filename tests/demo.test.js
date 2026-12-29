import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { timeLeft } from "../demo/growth.js";
import { FOLDER } from "../tools/folder.js";

const { DAY, Lawn } = await import(`../${FOLDER}/bin/lawn.js`), T = new Date(2027, 0, 10, 12).getTime();
const make = (...kinds) => { const lawn = new Lawn(null, T); lawn.places.arrange(kinds.flatMap((kind, i) => (kind ? [{ context: `${i}`, id: null, kind, col: i % 5, row: Math.floor(i / 5) }] : [])), { cols: 5, now: T }); return lawn; };

test("everything the demo page loads runs in a browser", () => {
  const seen = new Set(), follow = (url) => {
    if (seen.has(url.href)) return;
    seen.add(url.href);
    for (const [, path] of readFileSync(url, "utf8").matchAll(/^import .*?"(.+?)";/gm)) { assert.ok(path.startsWith("."), `${url.pathname} needs ${path}`); follow(new URL(path, url)); }
  };
  follow(new URL("../demo/demo.js", import.meta.url));
  assert.ok(seen.size > 5);
});
test("time left: until everything reachable is full, and the lawn itself stays as it is", () => {
  for (const kinds of [["grass", ...Array(14).fill("soil")], ["grass", "soil", null, "soil"], Array(15).fill("grass")]) {
    const lawn = make(...kinds), before = JSON.stringify(lawn), left = timeLeft(lawn);
    assert.equal(JSON.stringify(lawn), before);
    lawn.advance(T + left + DAY / 10);
    const full = lawn.laid.filter(({ grass }) => grass === 1).length;
    assert.equal(full, kinds[2] === null ? 2 : 15);
    assert.ok(left > 1.5 * DAY && left < 40 * DAY);
  }
  assert.equal(timeLeft(make("soil", "soil")), 0);
  assert.equal(timeLeft(make()), 0);
});

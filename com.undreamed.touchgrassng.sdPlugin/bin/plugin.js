// Connects to Stream Deck and keeps everything running.
import { appendFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { Deck } from "./deck.js";
import { Lawn } from "./lawn.js";
import { plant } from "./planter.js";
import { png } from "./png.js";
import { Preview } from "./preview.js";
import { followProfiles, readProfiles } from "./profiles.js";
import { FIELDS, aboutUpdates, clean, textsFor } from "./settings.js";
import { Updates } from "./updates.js";

const { UUID, URL: HOME, Version } = JSON.parse(readFileSync(new URL("../manifest.json", import.meta.url), "utf8"));
const FPS = { smooth: 10, calm: 4, off: 1 }, PREVIEW_FPS = 15, IN_FLIGHT = 2, LOST = 2000; // frames on the way before new ones are skipped, and when a reply counts as lost
const SPRAWL = 30e3, REFUSED = 10 * 60e3, RECOUNT = 60e3;

const LOG = new URL("../logs/plugin.log", import.meta.url);
mkdirSync(new URL("./", LOG), { recursive: true });
writeFileSync(LOG, "");
const log = (...parts) => appendFileSync(LOG, `${new Date().toISOString()} ${parts.join(" ")}\n`);
process.on("uncaughtException", (error) => { log("error:", error.stack); process.exit(1); });

const args = {};
for (let i = 2; i < process.argv.length; i += 2) args[process.argv[i].replace(/^-+/, "")] = process.argv[i + 1];
const info = JSON.parse(args.info ?? "{}"), devices = new Map((info.devices ?? []).map((one) => [one.id, one]));
const socket = new WebSocket(`ws://127.0.0.1:${args.port}`), send = (message) => socket.readyState === WebSocket.OPEN && socket.send(JSON.stringify(message));

let saved = null, lawn = null, updates = null, settings = clean(), preview = null, trouble = "";
const decks = new Map(), keys = new Map(); // device id -> { deck, keys, timer, pending }, context -> { col, row, kind, settings, home, last }
const pending = [];

const store = () => send({ event: "setGlobalSettings", context: args.pluginUUID, payload: Object.assign(saved, settings, { lawn, updates }) });
const remember = (context, value) => { if (keys.has(context)) keys.get(context).settings = value; send({ event: "setSettings", context, payload: value }); };
const language = () => (settings.language === "auto" ? info.application?.language : settings.language);
const configure = () => { settings = clean(saved); return lawn.configure({ speed: settings.speed, care: settings.care === "on" }); };

// --- Painting ---
function tick(home) {
  clearTimeout(home.timer);
  if (!home.keys.size) return;
  const start = performance.now(), { deck } = home;
  if (lawn) {
    lawn.advance(Date.now());
    if (preview && !preview.play()) preview = null;
    const fresh = deck.sort(lawn, remember);
    if (fresh) { if (fresh.length) preview = null; store(); recount(fresh.length > 0); }
    paint(home, start);
    sprawl(home);
  }
  const fps = preview ? PREVIEW_FPS : deck.busy ? FPS.smooth : FPS[settings.motion];
  home.timer = setTimeout(tick, Math.max(4, 1000 / fps - (performance.now() - start)), home);
}
function paint(home, now) {
  const { deck } = home;
  if (home.waiting.length >= IN_FLIGHT) { if (now - home.waiting[0] < LOST) return; home.waiting.length = 0; }
  const image = deck.paint(lawn, settings, preview);
  let sent = false;
  for (const [context, key] of home.keys) {
    const i = key.col + key.row * deck.cols;
    if (!deck.tiles.has(i)) continue;
    const raw = image(i);
    if (key.last?.equals(raw)) continue;
    key.last = raw;
    sent = true;
    send({ event: "setImage", context, payload: { image: `data:image/png;base64,${png(raw, deck.meadow.key * deck.scale).toString("base64")}` } });
  }
  if (!sent) return;
  home.waiting.push(now);
  pending.push(home);
  send({ event: "getGlobalSettings", context: args.pluginUUID }); // its reply tells that everything before has been processed
}

// --- What the profile files know ---
let counted = 0;
async function recount(news) {
  if (!news && Date.now() - counted < RECOUNT) return;
  counted = Date.now();
  for (const pause of news ? [0, 700, 2500] : [0]) {
    await new Promise((done) => setTimeout(done, pause));
    const count = await readProfiles(UUID), copied = count ? lawn.places.unshare(count) : []; // a copied page becomes independent first
    for (const [context, id] of copied) remember(context, { tile: id });
    if (copied.length || (count && lawn.places.recount(count))) store();
  }
}
let next = 0, sprawling = false;
async function sprawl(home = null) {
  if (settings.wild !== "on" || sprawling || !lawn || (home && Date.now() < next)) return;
  sprawling = true;
  next = Date.now() + SPRAWL;
  try {
    const count = await readProfiles(UUID), spot = count && lawn.sprawl(count, home ? [...home.deck.tiles.values()] : [], home?.deck ?? {});
    if (!spot) return;
    lawn.expected = `${spot.page}|${spot.col},${spot.row}`;
    const problem = await plant({ action: `${UUID}.soil`, ...spot });
    if (problem) lawn.expected = null;
    if (/not displayed|already exists/i.test(problem)) return; // flipped away meanwhile, or somebody was faster
    if (problem) next = Date.now() + REFUSED;
    if (problem !== trouble) log(problem ? `wild growth: ${problem}` : "wild growth works");
    trouble = problem;
  } finally { sprawling = false; }
}

// --- Settings page ---
let asking = null; // the page that is open: { action, context }
function answer({ action, context, payload }) {
  if (!lawn) return;
  asking = { action, context };
  if (payload?.press === "preview") preview = preview ? null : lawn.laid.length ? new Preview(lawn) : null;
  const changed = FIELDS.filter(({ id, choices }) => choices?.includes(payload?.set?.[id]));
  if (changed.length) {
    for (const { id } of changed) saved[id] = payload.set[id];
    configure();
    store();
    if (changed.some(({ id }) => id === "wild")) next = 0;
  }
  if (payload?.press || changed.length) for (const home of decks.values()) tick(home);
  if (payload?.press === "look") updates.look({ asked: true });
  else if (payload?.press === "install") updates.install();
  else if (payload?.press === "page") send({ event: "openUrl", payload: { url: updates.page } });
  else if (settings.lookup === "daily") updates.look();
  show();
}
function show() {
  if (!asking) return;
  const text = textsFor(language()), { banner, hint } = aboutUpdates(updates, language());
  send({ event: "sendToPropertyInspector", ...asking, payload: { page: {
    lang: language(), note: settings.wild === "on" && trouble ? `${text.trouble}\n\n${text.note}` : text.note, banner,
    fields: FIELDS.map(({ id, choices, button = false }) => ({ id, button, value: settings[id], label: id === "preview" && preview ? text.stop : text.fields[id], ...(id === "look" && { hint }), choices: choices?.map((one) => [one, text.choices[id][one]]) })),
  } } });
}

// --- Messages from Stream Deck ---
const placed = (home) => home.deck.watch.placed([...home.keys].map(([context, { col, row, kind, settings: own }]) => ({ context, col, row, kind, settings: own })));
const handlers = {
  didReceiveGlobalSettings({ payload }) {
    if (saved) return void pending.shift()?.waiting.shift();
    saved = { ...payload.settings };
    lawn = new Lawn(saved.lawn);
    configure();
    updates = new Updates({ url: HOME, version: Version, saved: saved.updates, changed: () => { store(); show(); }, ...(process.env.STREAMDECK_UPDATES === "none" && { fetch: async () => { throw new Error("switched off for tests"); } }) });
    followProfiles(() => { recount(true); sprawl(); });
    for (const home of decks.values()) tick(home);
  },
  deviceDidConnect({ device, deviceInfo }) { devices.set(device, deviceInfo); },
  willAppear({ action, context, device, payload }) {
    if (!payload.coordinates) return; // inside a multi action
    const { type, size } = devices.get(device) ?? {}, { column: col, row } = payload.coordinates;
    if (!decks.has(device)) decks.set(device, { deck: new Deck({ cols: size?.columns ?? 5, rows: size?.rows ?? 3, type }), keys: new Map(), waiting: [], timer: null });
    const home = decks.get(device), key = { col, row, kind: action.split(".").at(-1), settings: payload.settings ?? {}, home, last: null };
    keys.set(context, key);
    home.keys.set(context, key);
    placed(home);
    if (home.keys.size === 1) { clearTimeout(home.timer); home.timer = setTimeout(tick, 30, home); }
  },
  willDisappear({ context }) {
    const key = keys.get(context);
    if (!key) return;
    keys.delete(context);
    key.home.keys.delete(context);
    if (key.home.keys.size) return placed(key.home);
    clearTimeout(key.home.timer);
    key.home.waiting.length = 0;
    key.home.deck.close();
  },
  keyDown({ context }) {
    const { home, col, row } = keys.get(context) ?? {}, i = home && col + row * home.deck.cols;
    if (!lawn || !home?.deck.tiles.has(i)) return;
    if (preview) preview = null;
    else if (home.deck.press(i, lawn)) store();
    tick(home);
  },
  keyUp({ context }) { const key = keys.get(context); key?.home.deck.release(key.col + key.row * key.home.deck.cols); },
  sendToPlugin: answer,
};
socket.addEventListener("open", () => {
  send({ event: args.registerEvent, uuid: args.pluginUUID });
  send({ event: "getGlobalSettings", context: args.pluginUUID });
  log("connected, Node", process.version);
});
socket.addEventListener("message", ({ data }) => { const message = JSON.parse(data); handlers[message.event]?.(message); });
socket.addEventListener("close", () => process.exit(0));
